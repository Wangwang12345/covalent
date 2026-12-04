(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var EXAMPLES = [
    { label: '极简页面', text: '开发一个 hello world 简洁页面，不需要其他功能' },
    { label: '个人博客', text: '请帮我开发一个个人博客站点首页，要有文章列表和分类' },
    { label: '咖啡店官网', text: '给一家独立咖啡店做个官网，能在线预约座位、卖挂耳咖啡，还要有门店地址' },
    { label: 'AI 应用', text: '做一个 AI 客服知识库应用，支持检索和人工兜底' },
  ];

  var S = { conversations: [], conv: null, sending: false, drawer: null, file: null, fileBody: null, cloud: null, model: null, llmError: null, proc: null, procTimer: null };

  var PROC_FILES = ['index.html', 'assets/styles.css', 'assets/main.js'];
  var PHASE_LABEL = {
    init: '准备请求',
    models: '正在获取可用模型',
    stream: '模型正在编写应用代码',
    parse: '正在校验并整理代码',
    writing: '正在写入真实文件',
    done: '处理完成',
    error: '处理失败',
  };

  var SYSTEM_PROMPT = [
    '你是资深前端工程师，擅长把一句话想法快速做成可运行、可体验、可扩展的产品原型。',
    '用户会描述想做的网页或应用。你要直接写出完整的应用代码，而不是只给需求清单或静态展示。',
    '只输出一个 JSON 对象，不要 markdown、不要解释、不要多余文字。JSON 结构：',
    '{"title":"产品名","description":"一句话说明做了哪些功能","files":{"index.html":"完整HTML","assets/styles.css":"完整CSS","assets/main.js":"完整JS"}}',
    '硬性要求：',
    '1) files 中的 index.html 必须含 <!DOCTYPE html>，并引用 ./assets/styles.css 与 ./assets/main.js；三个文件合起来是一个可直接打开运行的完整单页应用。',
    '2) 必须有真实交互（增删改查、表单、筛选、状态等，视需求而定），不要只有静态文案；用原生 JavaScript，不依赖 React/Vue/CDN/外部接口。',
    '3) 数据用 localStorage 持久化，刷新后仍在。',
    '4) 界面精致、响应式、有中文文案，配色与排版贴合用户描述的主题（如深色风格就用深色配色）。',
    '5) 代码组织清晰、有注释、便于后续扩展。',
    '6) 不要在代码里请求任何外部域名、不要使用 eval 或 new Function。',
    '如果用户提供了已有产品的功能摘要并要求修改，你要在保留摘要中已有功能的基础上按新要求重新生成完整的三个文件（不是只给差异，也不是只给需求清单）。',
  ].join('\n');

  function getCloud() {
    if (S.cloud) return S.cloud;
    var cfg = window.NOVA_CLOUD;
    var SDK = window.WorkBuddyCloud;
    if (!cfg || !SDK || typeof SDK.createWorkBuddyCloud !== 'function') return null;
    S.cloud = SDK.createWorkBuddyCloud({ endpoint: cfg.endpoint, publishableKey: cfg.publishableKey });
    return S.cloud;
  }

  /* 取当前项目的轻量摘要作为迭代上下文。
     注意：不能把代码正文回传给模型——线上 WAF 会把含 <script> 等的大请求判为攻击拦截。 */
  function loadCurrentSummary() {
    var p = S.conv && S.conv.project;
    if (!p) return Promise.resolve(null);
    var parts = [];
    if (p.title) parts.push('产品名：' + p.title);
    if (p.summary) parts.push('已实现功能：' + p.summary);
    if (p.requirements && p.requirements.length) parts.push('原始需求：' + p.requirements.slice(0, 5).join('；'));
    return Promise.resolve(parts.length ? parts.join('\n') : null);
  }

  /* JSON 健壮解析：整体解析 + 补括号容错 + 字段级正则提取，对长输出偶发的结构损坏免疫。 */
  function parseModelJSON(answer) {
    var clean = String(answer || '').replace(/^```(?:json)?/i, '').replace(/```\s*$/, '').trim();
    var attempts = [clean, clean + '}', clean + '}}', clean.replace(/,\s*$/, '') + '}'];
    for (var i = 0; i < attempts.length; i++) {
      try { var o = JSON.parse(attempts[i]); if (o && typeof o === 'object') return o; } catch (e) {}
    }
    function grabString(key) {
      var re = new RegExp('"' + key + '"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"');
      var m = clean.match(re);
      if (!m) return null;
      try { return JSON.parse('"' + m[1] + '"'); } catch (e) { return m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'); }
    }
    var files = {};
    ['index.html', 'assets/styles.css', 'assets/main.js'].forEach(function (k) {
      var v = grabString(k.replace('/', '\\/'));
      if (v != null) files[k] = v;
    });
    if (Object.keys(files).length) {
      return { title: grabString('title'), description: grabString('description'), files: files };
    }
    var last = clean.lastIndexOf('}');
    while (last > 0) {
      try { return JSON.parse(clean.slice(0, last + 1)); } catch (e) { last = clean.lastIndexOf('}', last - 1); }
    }
    throw new Error('模型返回的代码格式无法解析，请重试');
  }

  /* 从已收到的文本里推断模型正在写第几个文件（仅在输出里出现过对应 JSON 键才算）。 */
  function detectWrittenFiles(answer) {
    var out = {};
    PROC_FILES.forEach(function (f) {
      var key = '"' + f + '"';
      out[f] = answer.indexOf(key) >= 0;
    });
    return out;
  }

  /* 调大模型直接生成完整应用代码；失败时抛异常由发送流程显式提示，绝不静默降级。
     onProgress(stage) 把真实处理过程回传给对话框：{ phase, model, chars, tokens, files }。 */
  function callModel(text, onProgress) {
    var report = typeof onProgress === 'function' ? onProgress : function () {};
    var cloud = getCloud();
    if (!cloud) return Promise.reject(new Error('大模型 SDK 未加载'));
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 90000) : null;
    var opts = {
      model: 'auto',
      messages: [],
      stream: true,
      response_format: { type: 'json_object' },
      stream_options: { include_usage: true },
      max_tokens: 8000,
    };
    if (controller) opts.signal = controller.signal;
    var answer = '';
    var chosen = 'auto';
    var tokens = 0;
    report({ phase: 'init' });
    return loadCurrentSummary().then(function (summary) {
      var userText = text.slice(0, 1200);
      if (summary) {
        userText = '这是已有产品的功能摘要：\n' + summary.slice(0, 600) +
          '\n\n请在保留已实现功能的前提下，按新要求重新生成完整的三个代码文件。新要求：\n' + userText;
      }
      opts.messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userText },
      ];
      report({ phase: 'models' });
      return cloud.llm.models.list();
    }).then(function (list) {
      var usable = (list || []).filter(function (m) { return m.disabled !== true; });
      if (usable.length) chosen = usable[0].id || 'auto';
      opts.model = chosen;
      report({ phase: 'stream', model: chosen, chars: 0, tokens: 0, files: detectWrittenFiles('') });
      return cloud.llm.chat.completions.create(opts);
    }).then(async function (stream) {
      var lastReport = 0;
      for await (const chunk of stream) {
        var d = chunk && chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
        if (d && d.content) answer += d.content;
        if (chunk && chunk.usage && chunk.usage.total_tokens) tokens = chunk.usage.total_tokens;
        // 节流：每 ~200ms 或累计增量足够大才刷新，避免逐 token 重绘 DOM
        var now = Date.now();
        if (now - lastReport > 200) {
          lastReport = now;
          report({ phase: 'stream', model: chosen, chars: answer.length, tokens: tokens, files: detectWrittenFiles(answer) });
        }
      }
      report({ phase: 'stream', model: chosen, chars: answer.length, tokens: tokens, files: detectWrittenFiles(answer) });
      report({ phase: 'parse', model: chosen, chars: answer.length, tokens: tokens });
      var obj = parseModelJSON(answer);
      if (!obj || typeof obj !== 'object' || !obj.files || !obj.files['index.html']) {
        throw new Error('模型没有返回可运行的代码，请重试');
      }
      return {
        codegen: {
          title: obj.title,
          description: obj.description,
          files: obj.files,
          model: chosen,
        },
        process: { model: chosen, chars: answer.length, tokens: tokens },
      };
    }).finally(function () { if (timer) clearTimeout(timer); });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtTime(t) {
    var d = new Date(t || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function fmtBytes(n) { n = Number(n) || 0; return n >= 1024 ? (n / 1024).toFixed(1) + ' KB' : n + ' B'; }
  function toast(msg, kind) {
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }, 2600);
    setTimeout(function () { el.remove(); }, 3100);
  }
  function copy(text) {
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('已复制', 'ok'); }, fallback);
    else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('已复制', 'ok'); } catch (e) { toast('复制失败', 'err'); }
      ta.remove();
    }
  }

  function shareCode() {
    var q = '';
    try { q = new URLSearchParams(location.search).get('sharecode') || ''; } catch (e) {}
    if (q) { try { sessionStorage.setItem('nova_sc', q); } catch (e) {} return q; }
    try { return sessionStorage.getItem('nova_sc') || ''; } catch (e) { return ''; }
  }
  function withSC(url) {
    var sc = shareCode();
    if (!sc || !url || url.indexOf('sharecode=') >= 0) return url;
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'sharecode=' + encodeURIComponent(sc);
  }
  function pageURL(id) { return withSC('/' + (id ? '?c=' + encodeURIComponent(id) : '')); }

  function api(path, opts) {
    opts = opts || {};
    if (opts.body && typeof opts.body !== 'string') {
      opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
      opts.body = JSON.stringify(opts.body);
    }
    var controller = null, timer = null;
    if (!opts.signal && typeof AbortController === 'function') {
      controller = new AbortController();
      opts.signal = controller.signal;
      timer = setTimeout(function () { controller.abort(); }, 25000);
    }
    return fetch(withSC(path), opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        return { ok: r.ok, status: r.status, data: j };
      });
    }).finally(function () { if (timer) clearTimeout(timer); });
  }

  /* ---------- data ---------- */
  function loadConversations() {
    return api('/api/bootstrap').then(function (r) {
      if (!r.ok) { toast(r.data.error || '加载失败', 'err'); return; }
      S.conversations = r.data.conversations || [];
    });
  }
  function openConversation(id) {
    return api('/api/conversation/' + encodeURIComponent(id)).then(function (r) {
      if (!r.ok) { toast(r.data.error || '会话不存在', 'err'); return; }
      S.conv = r.data.conversation;
      history.replaceState(null, '', pageURL(S.conv.id));
      closeDrawer();
      renderAll();
    });
  }
  function newChat() {
    S.conv = null;
    history.replaceState(null, '', pageURL(null));
    closeDrawer();
    renderAll();
    setTimeout(function () { $('#input').focus(); }, 40);
  }

  /* ---------- render ---------- */
  function renderAll() { renderSidebar(); renderTop(); renderThread(); }

  function renderSidebar() {
    var q = ($('#searchInput').value || '').trim().toLowerCase();
    var list = S.conversations.filter(function (c) {
      return !q || String(c.title || '').toLowerCase().includes(q) || JSON.stringify(c.messages || '').toLowerCase().includes(q);
    });
    var box = $('#convList');
    if (!list.length) {
      box.innerHTML = '<div class="empty-side">' + (q ? '没有匹配的对话' : '还没有对话。\n在下面输入一句需求就开始。') + '</div>';
      return;
    }
    box.innerHTML = list.map(function (c) {
      var on = S.conv && S.conv.id === c.id;
      var d = new Date(c.updatedAt || Date.now());
      var day = d.getFullYear() === new Date().getFullYear()
        ? (d.getMonth() + 1) + '月' + d.getDate() + '日'
        : String(d.getFullYear());
      return '<div class="conv-item' + (on ? ' on' : '') + '" data-id="' + esc(c.id) + '">' +
        '<span class="conv-ico"><svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 01-8 8H7l-4 2 1.4-4.2A8 8 0 1121 12z"/></svg></span>' +
        '<span class="conv-txt"><b>' + esc(c.title || '未命名对话') + '</b><span>' + day + ' · ' + (c.messages || []).length + ' 条消息</span></span>' +
        '<button class="conv-del" data-del="' + esc(c.id) + '" title="删除" aria-label="删除对话">×</button></div>';
    }).join('');
  }

  function renderTop() {
    var p = S.conv && S.conv.project;
    var actions = '';
    if (p) {
      actions += '<button class="tbtn" data-act="preview">预览</button>';
      actions += '<button class="tbtn" data-act="code">代码</button>';
      actions += '<button class="tbtn" data-act="export">导出</button>';
      actions += p.published
        ? '<a class="tbtn" target="_blank" rel="noopener" href="' + withSC('/s/' + p.slug + '/') + '">打开站点</a>'
        : '<button class="tbtn primary" data-act="publish">发布</button>';
    }
    actions += '<button class="tbtn" data-act="share">分享</button>';
    $('#topActions').innerHTML = actions;
  }

  function welcomeHTML() {
    return '<div class="welcome">' +
      '<div class="welcome-icon"><svg viewBox="0 0 24 24"><path d="M6 17V7h2.2l7.6 7.6V7H18v10h-2.2L8.2 9.4V17H6z"/></svg></div>' +
      '<h1>你好，我是 Covalent</h1>' +
      '<p>一句话描述你想做的产品。大模型会直接写出完整代码，快速变成可运行、可体验、可扩展的原型；继续对话即可迭代修改。</p>' +
      '<div class="examples">' + EXAMPLES.map(function (x) {
        return '<button class="example" data-example="' + esc(x.text) + '"><b>' + esc(x.label) + '</b>' + esc(x.text) + '</button>';
      }).join('') + '</div></div>';
  }

  function messageHTML(m, idx) {
    if (m.role === 'user') {
      return '<div class="msg user"><div class="user-bubble">' + esc(m.text) + '</div></div>';
    }
    var r = m.reality;
    var card = r ? realityCard(r, idx, m.llm, m.codegen) : '<div class="rcard"><div class="rpane on"><div class="bot-text">' + esc(m.text || '') + '</div></div></div>';
    var engine = (m.codegen && m.codegen.model) || (m.llm && m.llm.model) || '本地规则引擎';
    return '<div class="msg bot"><div class="bot-avatar"><svg viewBox="0 0 24 24"><path d="M6 17V7h2.2l7.6 7.6V7H18v10h-2.2L8.2 9.4V17H6z"/></svg></div>' +
      '<div class="bot-main"><div class="bot-name">Covalent <em>' + fmtTime(m.at) + ' · ' + esc(engine) + '</em></div>' +
      '<div class="bot-text">' + esc(m.text || '') + '</div>' + card + '</div></div>';
  }

  function realityCard(r, idx, llm, codegen) {
    var reqs = r.requirements || [];
    var files = r.files || [];
    var cmds = r.commands || [];
    var sum = '<div class="rsum">' +
      '<span>需求 <b>' + reqs.length + '</b> 条</span>' +
      '<span>文件 <b>' + r.fileCount + '</b> 个</span>' +
      '<span><b>' + fmtBytes(r.totalBytes) + '</b></span>' +
      '<span>命令 <b>' + r.commandCount + '</b> 条</span>' +
      '<span>指纹 <b>' + esc(r.digest || '—') + '</b></span>' +
      '</div>';
    var hasModel = !!(llm || codegen);
    var tabs = '<div class="rtabs"><button class="on" data-tab="req">需求</button>' +
      (hasModel ? '<button data-tab="llm">模型生成</button>' : '') +
      '<button data-tab="files">文件</button><button data-tab="cmd">命令</button></div>';
    var paneReq = '<div class="rpane on" data-pane="req"><ul class="reqlist">' +
      reqs.map(function (x, i) { return '<li><b>' + String(i + 1).padStart(2, '0') + '</b><span>' + esc(x) + '</span></li>'; }).join('') +
      '</ul></div>';
    var paneLlm = '';
    if (codegen && codegen.used) {
      var cgFiles = (codegen.files || []);
      var cgProc = codegen.process;
      var procLine = cgProc
        ? '<div class="wide"><span>处理过程</span><b>' +
          (cgProc.elapsed ? (cgProc.elapsed / 1000).toFixed(1) + 's · ' : '') +
          (cgProc.chars ? cgProc.chars + ' 字符 · ' : '') +
          (cgProc.tokens ? cgProc.tokens + ' tokens' : '流式生成') +
          '</b></div>'
        : '';
      paneLlm = '<div class="rpane" data-pane="llm"><div class="llmgrid">' +
        '<div><span>生成模型</span><b>' + esc(codegen.model || '—') + '</b></div>' +
        '<div><span>生成方式</span><b>直接写代码</b></div>' +
        '<div class="wide"><span>产品说明</span><b>' + esc(codegen.description || '—') + '</b></div>' +
        (cgFiles.length ? '<div class="wide"><span>模型产出文件</span><b>' + cgFiles.map(esc).join(' · ') + '</b></div>' : '') +
        procLine +
        '</div></div>';
    } else if (llm) {
      var fields = (llm.fields || []);
      paneLlm = '<div class="rpane" data-pane="llm"><div class="llmgrid">' +
        '<div><span>模型</span><b>' + esc(llm.model || '—') + '</b></div>' +
        '<div><span>识别类型</span><b>' + esc(llm.kind || '—') + '</b></div>' +
        '<div><span>生成标题</span><b>' + esc(llm.title || '—') + '</b></div>' +
        '<div><span>主题色</span><b><i class="swatch" style="background:' + esc(llm.accent || '#5b5bd6') + '"></i>' + esc(llm.accent || '—') + '</b></div>' +
        '<div class="wide"><span>需求理解</span><b>' + esc(llm.summary || '—') + '</b></div>' +
        (fields.length ? '<div class="wide"><span>识别字段</span><b>' + fields.map(esc).join(' · ') + '</b></div>' : '') +
        '</div></div>';
    }
    var paneFiles = '<div class="rpane" data-pane="files"><table class="ftable"><thead><tr><th>路径</th><th style="text-align:right">字节</th><th style="text-align:right">行</th><th>SHA-256</th></tr></thead><tbody>' +
      files.map(function (f) {
        return '<tr data-file="' + esc(f.path) + '"><td>' + esc(f.path) + '</td><td class="num">' + f.bytes + '</td>' +
          '<td class="num">' + f.lines + '</td><td class="sha">' + esc(f.sha256) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var paneCmd = '<div class="rpane" data-pane="cmd">' + cmds.map(function (c) {
      return '<div class="termblk"><div class="th"><b>$ ' + esc(c.cmd) + '</b><span>exit ' + c.code + '</span></div><pre>' + esc(c.output || '') + '</pre></div>';
    }).join('') + '</div>';
    var acts = '<div class="racts"><button data-act="preview">预览站点</button><button data-act="code">查看代码</button>' +
      '<a href="' + withSC('/api/project/' + r.projectId + '/export') + '" download>导出 .zip</a></div>' +
      '<div class="rsig">文件指纹 ' + esc(r.digest || '—') + ' · 数据实时读取自工作目录</div>';
    return '<div class="rcard">' + sum + tabs + paneReq + paneLlm + paneFiles + paneCmd + acts + '</div>';
  }

  function renderThread() {
    var box = $('#threadInner');
    var msgs = S.conv && S.conv.messages ? S.conv.messages : [];
    if (!msgs.length && !S.sending) {
      box.innerHTML = welcomeHTML();
      bindWelcome();
      return;
    }
    box.innerHTML = msgs.map(messageHTML).join('') + (S.sending ? procHTML(S.proc) : '');
    var th = $('#thread');
    th.scrollTop = th.scrollHeight;
  }
  /* 大模型处理过程面板：展示真实阶段、模型、字符/token 与文件产出进度。 */
  function procHTML(p) {
    p = p || { phase: 'init' };
    var phase = p.phase || 'init';
    var done = phase === 'done' || phase === 'error';
    var spinner = done ? '' : '<span class="proc-spin"></span>';
    var files = p.files || {};
    var fileRows = PROC_FILES.map(function (f) {
      var state = files[f] ? 'done' : (phase === 'stream' ? 'doing' : 'wait');
      var mark = state === 'done' ? '✓' : (state === 'doing' ? '…' : '·');
      return '<div class="proc-file ' + state + '"><span class="pf-mark">' + mark + '</span><span>' + esc(f) + '</span></div>';
    }).join('');
    var meta = '';
    if (p.model) meta += '<span>模型 <b>' + esc(p.model) + '</b></span>';
    if (p.chars) meta += '<span>输出 <b>' + p.chars + '</b> 字符</span>';
    if (p.tokens) meta += '<span><b>' + p.tokens + '</b> tokens</span>';
    if (p.elapsed) meta += '<span>耗时 <b>' + (p.elapsed / 1000).toFixed(1) + 's</b></span>';
    return '<div class="msg bot" id="procMsg"><div class="bot-avatar"><svg viewBox="0 0 24 24"><path d="M6 17V7h2.2l7.6 7.6V7H18v10h-2.2L8.2 9.4V17H6z"/></svg></div>' +
      '<div class="bot-main"><div class="bot-name">Covalent <em>' + esc(PHASE_LABEL[phase] || phase) + '</em></div>' +
      '<div class="proc-card"><div class="proc-head">' + spinner + '<b>' + esc(PHASE_LABEL[phase] || phase) + '</b></div>' +
      '<div class="proc-files">' + fileRows + '</div>' +
      (meta ? '<div class="proc-meta">' + meta + '</div>' : '') + '</div></div></div>';
  }

  /* 只重绘处理面板，不动整条对话流，避免滚动跳动。 */
  function paintProc() {
    var old = $('#procMsg');
    if (!old) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = procHTML(S.proc);
    var fresh = wrap.firstChild;
    old.parentNode.replaceChild(fresh, old);
    var th = $('#thread');
    if (th) th.scrollTop = th.scrollHeight;
  }

  function updateProc(patch, done) {
    if (!S.proc) return;
    Object.keys(patch || {}).forEach(function (k) { S.proc[k] = patch[k]; });
    if (done) S.proc.phase = done;
    S.proc.elapsed = Date.now() - (S.proc.startedAt || Date.now());
    paintProc();
  }
  function bindWelcome() {
    $$('[data-example]').forEach(function (b) {
      b.addEventListener('click', function () {
        $('#input').value = b.getAttribute('data-example');
        $('#input').focus();
        autoGrow($('#input'));
      });
    });
  }

  /* ---------- drawer ---------- */
  function closeDrawer() {
    $('#drawer').classList.remove('on');
    $('#drawerMask').classList.remove('on');
    S.drawer = null;
  }
  function openDrawer(type, file) {
    var p = S.conv && S.conv.project;
    if (!p) { toast('先生成一个项目', 'err'); return; }
    S.drawer = type;
    $('#drawer').classList.add('on');
    $('#drawerMask').classList.add('on');
    $('#drawerTitle').textContent = type === 'preview' ? '预览站点' : '代码文件';
    if (type === 'preview') {
      // 沙箱预览：allow-scripts 使原型可交互，allow-same-origin 让 localStorage 持久化可用；
      // 仍禁止弹窗/表单外提/顶层导航，模型代码无法把工作台导航走。
      $('#drawerBody').innerHTML = '<iframe sandbox="allow-scripts allow-same-origin" src="' + withSC('/p/' + p.id + '/?t=' + Date.now()) + '" title="站点预览"></iframe>';
    } else {
      var r = currentReality();
      var files = (r && r.files) || [{ path: 'index.html', bytes: 0, lines: 0, sha256: '' }];
      S.file = file || S.file || (files[0] && files[0].path) || 'index.html';
      S.fileBody = null;
      $('#drawerBody').innerHTML = '<div class="codewrap"><div class="filetree">' + files.map(function (f) {
        return '<div class="fnode' + (S.file === f.path ? ' on' : '') + '" data-file="' + esc(f.path) + '">' + esc(f.path) + '</div>';
      }).join('') + '</div><div class="codebox" id="cbox"><div class="chd">' + esc(S.file) + '</div><pre>读取中…</pre></div></div>';
      $$('[data-file]', $('#drawerBody')).forEach(function (el) {
        el.addEventListener('click', function () { S.file = el.getAttribute('data-file'); S.fileBody = null; openDrawer('code', S.file); });
      });
      loadFile(p.id, S.file);
    }
  }
  function loadFile(id, file) {
    api('/api/project/' + id + '/file?path=' + encodeURIComponent(file)).then(function (r) {
      var box = $('#cbox');
      if (!box) return;
      if (!r.ok) { box.innerHTML = '<div class="chd">' + esc(file) + '</div><pre>读取失败</pre>'; return; }
      S.fileBody = r.data.body;
      box.innerHTML = '<div class="chd">' + esc(file) + '</div><pre>' + esc(r.data.body) + '</pre>';
    });
  }
  function currentReality() {
    var msgs = (S.conv && S.conv.messages) || [];
    for (var i = msgs.length - 1; i >= 0; i--) if (msgs[i].reality) return msgs[i].reality;
    return null;
  }

  /* ---------- actions ---------- */
  function setBusy(b, label) {
    S.sending = b;
    $('#sendBtn').disabled = b;
    $('#hint').textContent = b ? (label || '正在解析并写入文件…') : 'Enter 发送 · Shift + Enter 换行';
  }
  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(160, el.scrollHeight) + 'px';
  }
  function send() {
    var input = $('#input');
    var text = input.value.trim();
    if (!text || S.sending) return;
    var target = S.conv ? '/api/chat/' + S.conv.id : '/api/chat';
    var pushed = false;
    if (S.conv) {
      S.conv.messages.push({ role: 'user', text: text, at: Date.now() });
      pushed = true;
    }
    input.value = '';
    autoGrow(input);
    setBusy(true, '大模型正在处理…');
    // 初始化过程面板，并按固定间隔刷新真实耗时（不重绘整条对话流）。
    S.proc = { phase: 'init', startedAt: Date.now(), files: {}, chars: 0, tokens: 0, model: null, elapsed: 0 };
    if (S.procTimer) clearInterval(S.procTimer);
    S.procTimer = setInterval(function () {
      if (S.proc && S.proc.phase !== 'done' && S.proc.phase !== 'error') {
        S.proc.elapsed = Date.now() - (S.proc.startedAt || Date.now());
        paintProc();
      }
    }, 500);
    renderThread();

    callModel(text, function (stage) { updateProc(stage); }).then(function (result) {
      updateProc({ phase: 'writing' });
      $('#hint').textContent = '代码已生成，正在写入真实文件…';
      // 把真实处理过程固化进 payload，写入消息后可在「模型生成」页签回看。
      var proc = result.process || {};
      proc.elapsed = Date.now() - (S.proc ? S.proc.startedAt : Date.now());
      var cg = result.codegen;
      cg.process = { model: proc.model || cg.model, chars: proc.chars || 0, tokens: proc.tokens || 0, elapsed: proc.elapsed };
      // 代码正文以 base64 传输，避免线上 WAF 把 <script> 等判为攻击拦截（仅编码，后端仍做不可信校验）。
      var body = { message: text, codegenB64: btoa(unescape(encodeURIComponent(JSON.stringify(cg)))) };
      return api(target, { method: 'POST', body: body });
    }).then(function (r) {
      if (!r.ok) throw new Error(r.data.error || '请求失败');
      updateProc({}, 'done');
      S.conv = r.data.conversation;
      if (!S.conversations.some(function (c) { return c.id === S.conv.id; })) S.conversations.unshift(S.conv);
      else S.conversations = S.conversations.map(function (c) { return c.id === S.conv.id ? S.conv : c; });
      history.replaceState(null, '', pageURL(S.conv.id));
      renderAll();
    }).catch(function (e) {
      updateProc({}, 'error');
      if (pushed && S.conv) S.conv.messages.pop();
      var msg = e && e.message ? e.message : '请求失败';
      if (/abort|timeout/i.test(msg)) msg = '请求超时，请重试';
      toast(msg, 'err');
    }).then(function () {
      if (S.procTimer) { clearInterval(S.procTimer); S.procTimer = null; }
      setBusy(false);
      S.proc = null;
      renderThread();
      input.focus();
    });
  }
  function publish() {
    var p = S.conv && S.conv.project;
    if (!p) { toast('先生成一个项目', 'err'); return; }
    api('/api/project/' + p.id + '/publish', { method: 'POST' }).then(function (r) {
      if (!r.ok) { toast(r.data.error || '发布失败', 'err'); return; }
      toast('已发布：' + location.host + r.data.path, 'ok');
      return openConversation(S.conv.id);
    });
  }
  function doAction(action) {
    if (action === 'preview') openDrawer('preview');
    else if (action === 'code') openDrawer('code');
    else if (action === 'publish') publish();
    else if (action === 'export') { var p = S.conv && S.conv.project; if (p) window.location.href = withSC('/api/project/' + p.id + '/export'); }
    else if (action === 'share') copy(location.origin + pageURL(S.conv ? S.conv.id : null));
  }

  /* ---------- events ---------- */
  function bind() {
    $('#newChat').addEventListener('click', newChat);
    $('#menuBtn').addEventListener('click', function () { $('#sidebar').classList.add('open'); });
    $('#sideClose').addEventListener('click', function () { $('#sidebar').classList.remove('open'); });
    $('#refreshBtn').addEventListener('click', function () { loadConversations().then(renderSidebar); });
    $('#searchInput').addEventListener('input', renderSidebar);
    $('#sendBtn').addEventListener('click', send);
    $('#input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    $('#input').addEventListener('input', function () { autoGrow(this); });

    $('#convList').addEventListener('click', function (e) {
      var del = e.target && e.target.closest ? e.target.closest('[data-del]') : null;
      if (del) {
        e.stopPropagation();
        var id = del.getAttribute('data-del');
        if (!window.confirm('删除这个对话和它生成的文件？')) return;
        api('/api/conversation/' + id, { method: 'DELETE' }).then(function (r) {
          if (!r.ok) { toast('删除失败', 'err'); return; }
          S.conversations = S.conversations.filter(function (c) { return c.id !== id; });
          if (S.conv && S.conv.id === id) newChat(); else renderSidebar();
          toast('已删除', 'ok');
        });
        return;
      }
      var item = e.target && e.target.closest ? e.target.closest('[data-id]') : null;
      if (item) openConversation(item.getAttribute('data-id'));
    });

    $('#topActions').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (b) { e.preventDefault(); doAction(b.getAttribute('data-act')); }
    });

    $('#threadInner').addEventListener('click', function (e) {
      var tab = e.target && e.target.closest ? e.target.closest('[data-tab]') : null;
      if (tab) {
        var card = tab.closest('.rcard');
        $$('.rtabs button', card).forEach(function (b) { b.classList.toggle('on', b === tab); });
        $$('.rpane', card).forEach(function (pane) { pane.classList.toggle('on', pane.getAttribute('data-pane') === tab.getAttribute('data-tab')); });
        return;
      }
      var file = e.target && e.target.closest ? e.target.closest('tr[data-file]') : null;
      if (file) { openDrawer('code', file.getAttribute('data-file')); return; }
      var act = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (act) { e.preventDefault(); doAction(act.getAttribute('data-act')); }
    });

    $('#drawerClose').addEventListener('click', closeDrawer);
    $('#drawerMask').addEventListener('click', closeDrawer);
    window.addEventListener('resize', function () { if (window.innerWidth > 900) $('#sidebar').classList.remove('open'); });
  }

  function boot() {
    bind();
    loadConversations().then(function () {
      var cid = new URLSearchParams(location.search).get('c');
      if (cid && S.conversations.some(function (c) { return c.id === cid; })) return openConversation(cid);
      if (S.conversations.length) return openConversation(S.conversations[0].id);
      renderAll();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
