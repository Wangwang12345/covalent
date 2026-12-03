/* Covalent studio */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ACC = { violet: '124,92,255', cyan: '14,159,180', orange: '249,115,22', green: '15,159,110', pink: '224,57,155' };
  var COST = { build: 40, tweak: 5 };

  var S = {
    me: null, projects: [], project: null,
    panel: 'term', session: 1, device: 'desktop',
    file: null, fileBody: null,
    timer: null, newMode: false,
    stepCount: -1, noteCount: -1, termCount: -1, working: true,
    fit: null
  };

  /* ---------- utils ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg, kind) {
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }, 2800);
    setTimeout(function () { el.remove(); }, 3300);
  }
  function api(path, opts) {
    opts = opts || {};
    if (opts.body && typeof opts.body !== 'string') {
      opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
      opts.body = JSON.stringify(opts.body);
    }
    return fetch(withSC(path), opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, data: j }; });
    });
  }
  function copy(t) {
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('已复制', 'ok'); }, fb);
    else fb();
    function fb() {
      var ta = document.createElement('textarea');
      ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('已复制', 'ok'); } catch (e) { toast('复制失败', 'err'); }
      ta.remove();
    }
  }
  function kb(n) { return n >= 1024 ? (n / 1024).toFixed(1) + ' KB' : n + ' B'; }
  function firstLines(t, n) {
    return String(t || '').split('\n').slice(0, n).join('\n');
  }
  function lineCount(t) { return String(t || '').split('\n').length; }

  /* 线上链接靠 ?sharecode=… 鉴权。站内跳转、接口调用、复制出的链接
     都必须带上它，否则刷新或点一下就 403「链接不完整」。 */
  function shareCode() {
    var q = '';
    try { q = new URLSearchParams(location.search).get('sharecode') || ''; } catch (e) { q = ''; }
    if (q) { try { sessionStorage.setItem('cv_sc', q); } catch (e) {} return q; }
    try { return sessionStorage.getItem('cv_sc') || ''; } catch (e) { return ''; }
  }
  function withSC(url) {
    var sc = shareCode();
    if (!sc || !url || url.indexOf('sharecode=') >= 0 || url.charAt(0) === '#') return url;
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'sharecode=' + encodeURIComponent(sc);
  }
  window.cvWithSC = withSC;
  function fixLinks(root) {
    $$('a[href^="/"]', root || document).forEach(function (a) {
      var h = a.getAttribute('href');
      if (h && h.indexOf('sharecode=') < 0) a.setAttribute('href', withSC(h));
    });
  }

  /* ---------- data ---------- */
  function loadMe() { return api('/api/me').then(function (r) { if (r.ok) { S.me = r.data; paintCredits(); } }); }
  function loadProjects() {
    return api('/api/projects').then(function (r) { if (r.ok) { S.projects = r.data.projects || []; paintSide(); } });
  }
  function openProject(id) {
    stopPoll();
    api('/api/project/' + id).then(function (r) {
      if (!r.ok) {
        toast(r.status === 403
          ? '接口被拒绝了：当前链接缺少访问凭证。请用带 ?sharecode=… 的完整分享链接重新打开。'
          : (r.data.error || '项目不存在'), 'err');
        goHome(); return;
      }
      S.project = r.data.project;
      S.newMode = false;
      S.file = null; S.fileBody = null;
      S.stepCount = -1; S.noteCount = -1; S.termCount = -1;
      history.replaceState(null, '', location.pathname + location.search + '#/p/' + id);
      render();
      closeSide();
      if (!S.project.run.done) startPoll();
      else loadProjects();
    });
  }
  function closeSide() {
    var sd = $('#side');
    if (sd && window.innerWidth <= 1080) sd.classList.remove('open');
    var mb = $('#menuBtn');
    if (mb) mb.style.visibility = '';
  }
  function goHome() {
    stopPoll();
    S.project = null;
    S.newMode = false;
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  function startPoll() {
    stopPoll();
    S.timer = setInterval(function () {
      if (!S.project) return stopPoll();
      api('/api/project/' + S.project.id).then(function (r) {
        if (!r.ok) return;
        var wasDone = S.project.run.done;
        S.project = r.data.project;
        paintTop();
        syncLog();
        if (S.panel === 'term') appendTerm();
        if (!wasDone && S.project.run.done) {
          stopPoll();
          toast('代码写完了，可以发布', 'ok');
          loadProjects();
          loadMe();
          if (S.panel === 'preview') paintRight(true);
        }
      });
    }, 620);
  }
  function stopPoll() { if (S.timer) { clearInterval(S.timer); S.timer = null; } }

  /* ---------- chrome ---------- */
  function paintCredits() {
    if (!S.me) return;
    $('#cbar').style.width = Math.max(0, Math.min(100, (S.me.credits / S.me.cap) * 100)) + '%';
    $('#cnum').textContent = S.me.credits;
  }
  function paintSide() {
    var list = $('#slist');
    if (!S.projects.length) {
      list.innerHTML = '<div class="grp">项目</div><div style="padding:12px 8px;font-size:11.5px;color:var(--dim);line-height:1.7">还没有项目。</div>';
      return;
    }
    list.innerHTML = '<div class="grp">项目 · ' + S.projects.length + '</div>' + S.projects.map(function (p) {
      var on = S.project && S.project.id === p.id;
      return '<div class="pitem' + (on ? ' on' : '') + (p.done ? ' done' : ' live') + '" data-id="' + p.id + '">' +
        '<span class="pc" style="background:rgb(' + (ACC[p.accent] || ACC.violet) + ')">' + esc(p.brand.charAt(0)) + '</span>' +
        '<div class="pt"><b>' + esc(p.brand) + '</b><span><i></i>' +
        (p.done ? (p.published ? '已上线 · ' + p.views + ' 次' : esc(p.domainLabel)) : '写代码中') + '</span></div></div>';
    }).join('');
    $$('.pitem', list).forEach(function (el) {
      el.addEventListener('click', function () {
        $('#side').classList.remove('open');
        openProject(el.getAttribute('data-id'));
      });
    });
  }

  function paintTop() {
    var p = S.project;
    var top = $('#top');
    if (!p) {
      top.innerHTML = '<div class="ptitle">工作台</div><span class="sp"></span>' +
        '<a class="btn btn-ghost" href="/">返回首页</a>';
      return;
    }
    var acc = ACC[p.accent] || ACC.violet;
    var right = '';
    if (p.run.done) {
      if (p.historyCount > 0) right += '<button class="btn btn-ghost" data-a="undo" title="撤销上一步修改">撤销</button>';
      if (p.published) {
        right += '<button class="btn btn-ghost" data-a="copy">复制链接</button>';
        right += '<a class="btn btn-ghost" href="/s/' + p.slug + '/" target="_blank" rel="noopener">打开</a>';
      } else {
        right += '<button class="btn btn-primary" data-a="publish">发布</button>';
      }
    } else {
      right += '<span class="chip" style="border-color:rgba(34,211,238,.35);color:var(--ac2);font-size:11.5px"><span class="dot-live"></span>写代码中</span>';
    }
    top.innerHTML =
      '<div class="ptitle" style="--c:' + acc + '"><span class="sw"></span>' + esc(p.brand) +
      ' <span class="bd">' + esc(p.domainLabel) + '</span></div>' +
      '<span class="sp"></span>' +
      '<div class="seg" id="seg">' +
      ['term:终端', 'preview:预览', 'code:代码'].map(function (x) {
        var k = x.split(':')[0];
        return '<button data-panel="' + k + '" class="' + (S.panel === k ? 'on' : '') + '">' + x.split(':')[1] + '</button>';
      }).join('') + '</div>' +
      right;

    $$('#seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.panel = b.getAttribute('data-panel');
        $$('#seg button').forEach(function (x) { x.classList.toggle('on', x === b); });
        paintRight();
      });
    });
    $$('[data-a]', top).forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-a');
        if (a === 'publish') doPublish();
        if (a === 'copy') copy(withSC(location.origin + '/s/' + p.slug + '/'));
        if (a === 'undo') doUndo();
      });
    });
    fixLinks(top);
  }

  /* ---------- layout ---------- */
  function render() {
    paintSide(); paintTop();
    var work = $('#work');
    if (S.newMode || !S.project) { work.innerHTML = newView(); bindNew(work); fixLinks(work); return; }

    work.innerHTML =
      '<div class="st-work">' +
      '<div class="st-left">' +
      '<div class="st-log" id="log"></div>' +
      '<div class="st-input">' +
      '<form id="chatForm"><input id="chatInput" maxlength="200" autocomplete="off" placeholder="让工程师改点什么，按 Return 发送">' +
      '<button class="btn btn-primary btn-sm" type="submit" id="sendBtn">发送</button></form>' +
      '<div class="hint"><span>试试：换成青色 · 改成浅色 · 标题再短一点 · 标题改成「…」 · 品牌名改成「…」</span></div>' +
      '</div></div>' +
      '<div class="st-right" id="right"></div>' +
      '</div>';

    S.stepCount = -1; S.noteCount = -1; S.termCount = -1;
    syncLog();
    paintRight();
    bindChat();
    fixLinks();
  }

  function newView() {
    return '<div class="empty2" style="flex:1">' +
      '<h2>今天让工程师做点什么？</h2>' +
      '<p>一句描述，他会在自己的工作目录里建目录、写文件、跑命令，最后给你一个能发布的站点。</p>' +
      '<form class="composer" id="build2" style="max-width:640px;width:100%;margin-top:22px">' +
      '<textarea id="idea2" rows="3" maxlength="300" placeholder="例如：给一家独立咖啡店做个官网，能在线预约座位、卖挂耳咖啡，还要有门店地址和常见问题…"></textarea>' +
      '<div class="cbar">' +
      '<select class="input" id="industry2" style="width:auto;padding:7px 30px 7px 11px;font-size:12.5px;border-radius:9px">' +
      '<option value="">行业：自动识别</option><option value="saas">SaaS 工具</option><option value="ai">AI 应用</option>' +
      '<option value="commerce">电商零售</option><option value="edu">教育课程</option><option value="health">健康运动</option>' +
      '<option value="creative">创意工作室</option><option value="food">餐饮本地</option><option value="travel">旅行住宿</option></select>' +
      '<select class="input" id="style2" style="width:auto;padding:7px 30px 7px 11px;font-size:12.5px;border-radius:9px">' +
      '<option value="dark">风格：深色高级</option><option value="light">风格：浅色清爽</option>' +
      '<option value="paper">风格：复古纸张</option><option value="bold">风格：高对比潮流</option></select>' +
      '<input class="input" id="brand2" maxlength="20" placeholder="品牌名（可选）" style="width:124px;padding:7px 11px;font-size:12.5px;border-radius:9px">' +
      '<span class="spacer"></span>' +
      '<span class="mini">' + COST.build + ' 积分</span>' +
      '<button class="btn btn-primary" type="submit">开始</button>' +
      '</div></form></div>';
  }

  function bindNew(root) {
    var form = $('#build2', root);
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var idea = $('#idea2', root).value.trim();
      if (idea.length < 4) { toast('再多写几个字', 'err'); return; }
      var btn = $('button[type=submit]', form);
      btn.disabled = true; btn.textContent = '派活中…';
      api('/api/projects', {
        method: 'POST',
        body: { idea: idea, industry: $('#industry2', root).value, style: $('#style2', root).value, brand: $('#brand2', root).value }
      }).then(function (r) {
        if (!r.ok) {
          toast(r.data.error || '失败', 'err');
          btn.disabled = false; btn.textContent = '开始';
          return;
        }
        loadMe(); loadProjects();
        openProject(r.data.id);
      });
    });
  }

  /* ---------- timeline (incremental) ---------- */
  function stepNode(step, idx) {
    var dot = '<div class="dot">' + (step.status === 'done' ? '✓' : '') + '</div>';
    var cls = 'tstep ' + (step.kind === 'say' ? 'say ' : '') + (step.kind === 'done' ? 'donecard ' : '') + step.status;

    if (step.kind === 'say') {
      return '<div class="' + cls + '">' + dot + '<div class="txt">' + esc(step.text) + '</div></div>';
    }
    if (step.kind === 'done') {
      return '<div class="' + cls + '">' + dot + '<div class="txt">' +
        '<div class="tool"><div class="th"><span class="ic run">✓</span>任务完成<span class="r">' + idx + ' steps</span></div>' +
        '<pre>' + esc(step.text) + '</pre></div></div></div>';
    }
    if (step.kind === 'cmd') {
      var outN = step.out ? lineCount(step.out) : 0;
      return '<div class="' + cls + '">' + dot + '<div class="txt"><div class="tool">' +
        '<div class="th"><span class="ic run">&gt;_</span>在终端中运行命令<span class="r">' +
        (step.status === 'done' ? (step.code === 0 ? 'exit 0' : 'exit ' + step.code) : '运行中…') + '</span></div>' +
        '<pre>$ ' + esc(step.cmd) + (step.out ? '\n' + esc(firstLines(step.out, 5)) : '') + '</pre>' +
        (outN > 5 ? '<div class="more">输出 ' + outN + ' 行，在右侧终端查看</div>' : '') +
        '</div></div></div>';
    }
    // write
    return '<div class="' + cls + '">' + dot + '<div class="txt"><div class="tool">' +
      '<div class="th"><span class="ic wr">◧</span>写入文件 <code>' + esc(step.file) + '</code>' +
      '<span class="r">' + (step.size ? '+' + kb(step.size) : '写入中…') + '</span></div>' +
      (step.preview ? '<pre>' + esc(firstLines(step.preview, 7)) + '</pre>' : '') +
      '<div class="more" data-open="' + esc(step.file) + '">查看完整文件 ›</div>' +
      '</div></div></div>';
  }

  function syncLog() {
    var log = $('#log');
    if (!log || !S.project) return;
    var p = S.project;

    if (S.stepCount < 0) {
      log.innerHTML = '<div class="agenthead"><span class="av">亚</span>' +
        '<div><b>' + esc(p.run.agent.name) + '</b><span>' + esc(p.run.agent.role) + ' · node 22 · /workspace</span></div>' +
        '<span class="st">' + (p.run.done ? '已交付' : Math.round(p.run.overall * 100) + '%') + '</span></div>';
      S.stepCount = 0; S.noteCount = 0;
    }

    var vis = p.run.steps.filter(function (s) { return s.status !== 'queued'; });
    if (vis.length > S.stepCount) {
      var frag = '';
      for (var i = S.stepCount; i < vis.length; i++) frag += stepNode(vis[i], i + 1);
      var running = $('#runningRow');
      if (running) running.remove();
      log.insertAdjacentHTML('beforeend', frag);
      S.stepCount = vis.length;
      log.scrollTop = log.scrollHeight;
    }

    // trailing running indicator
    var rr = $('#runningRow');
    if (!p.run.done) {
      if (!rr) {
        log.insertAdjacentHTML('beforeend', '<div class="tstep running" id="runningRow"><div class="dot"></div>' +
          '<div class="txt" style="font-size:12.5px;color:var(--dim)">正在处理…</div></div>');
      }
      log.scrollTop = log.scrollHeight;
    } else if (rr) rr.remove();

    // notes after the build
    var notes = p.notes || [];
    if (notes.length > S.noteCount) {
      for (var j = S.noteCount; j < notes.length; j++) {
        var n = notes[j];
        log.insertAdjacentHTML('beforeend', '<div class="bubble ' + (n.role === 'user' ? 'user' : 'bot') + '">' + esc(n.text) + '</div>');
      }
      S.noteCount = notes.length;
      log.scrollTop = log.scrollHeight;
    }

    $$('[data-open]', log).forEach(function (el) {
      if (el.dataset.bound) return;
      el.dataset.bound = '1';
      el.addEventListener('click', function () {
        S.file = el.getAttribute('data-open');
        S.panel = 'code';
        paintTop(); loadFile();
      });
    });
  }

  /* ---------- right panel ---------- */
  function paintRight(force) {
    var right = $('#right');
    if (!right || !S.project) return;
    if (S.panel === 'term') { paintTerm(); return; }
    if (S.panel === 'preview') { paintPreview(); return; }
    paintCode();
  }

  function paintTerm() {
    var right = $('#right');
    var p = S.project;
    right.innerHTML = '<div class="rp"><div class="rphd">' +
      '<button class="tabx ' + (S.session === 1 ? 'on' : '') + '" data-s="1">会话 1</button>' +
      '<button class="tabx ' + (S.session === 2 ? 'on' : '') + '" data-s="2">会话 2</button>' +
      '<span class="sp"></span><span class="mini">' + (S.session === 1 ? 'agent shell · /workspace' : 'http log · 预览请求') + '</span>' +
      '</div><div class="termbody" id="termbody"></div></div>';

    $$('.tabx', right).forEach(function (b) {
      b.addEventListener('click', function () { S.session = +b.getAttribute('data-s'); paintTerm(); });
    });
    S.termCount = -1;
    appendTerm();
  }

  function appendTerm() {
    var body = $('#termbody');
    if (!body || !S.project) return;
    var lines = S.project.term.filter(function (l) {
      return S.session === 2 ? l.kind === 'http' : l.kind !== 'http';
    });
    if (S.session === 2 && !lines.length) {
      body.innerHTML = '<div class="tline note">等待预览请求…（打开预览面板即会产生日志）</div>';
      return;
    }
    if (S.termCount < 0) { body.innerHTML = ''; S.termCount = 0; }
    if (lines.length > S.termCount) {
      var frag = '';
      for (var i = S.termCount; i < lines.length; i++) {
        frag += '<div class="tline ' + lines[i].kind + '">' + esc(lines[i].text) + '</div>';
      }
      body.insertAdjacentHTML('beforeend', frag);
      S.termCount = lines.length;
    }
    body.scrollTop = body.scrollHeight;
  }

  function paintPreview() {
    var right = $('#right');
    var p = S.project;
    var src = withSC('/p/' + p.id + '/?t=' + Date.now());
    right.innerHTML = '<div class="rp"><div class="rphd">' +
      '<span class="mini" style="font-family:var(--mono)">' + esc(location.host + '/p/' + p.id + '/') + '</span>' +
      '<span class="sp"></span>' +
      '<div class="seg" id="devseg"><button data-dev="desktop" class="' + (S.device === 'desktop' ? 'on' : '') + '">桌面</button>' +
      '<button data-dev="mobile" class="' + (S.device === 'mobile' ? 'on' : '') + '">手机</button></div>' +
      '<a class="btn btn-ghost btn-sm" href="' + withSC('/p/' + p.id + '/') + '" target="_blank" rel="noopener">新窗口</a>' +
      '<button class="btn btn-ghost btn-sm" data-rl="1">刷新</button>' +
      '</div><div class="pvwrap2"><div class="screen" id="pscreen"><iframe id="pframe" src="' + src + '" title="预览"></iframe></div></div></div>';

    var screen = $('#pscreen');
    var frame = $('#pframe');
    function fit() {
      var avail = screen.parentElement.clientWidth || 560;
      var W = S.device === 'mobile' ? 390 : 1280;
      var H = S.device === 'mobile' ? 844 : 1600;
      var s = Math.min(1, avail / W);
      frame.style.width = W + 'px';
      frame.style.height = H + 'px';
      frame.style.transform = 'scale(' + s + ')';
      screen.style.width = S.device === 'mobile' ? '390px' : '100%';
      screen.style.height = Math.round(H * s) + 'px';
    }
    S.fit = fit;
    fit(); setTimeout(fit, 50);

    $$('[data-dev]', right).forEach(function (b) {
      b.addEventListener('click', function () {
        S.device = b.getAttribute('data-dev');
        $$('[data-dev]', right).forEach(function (x) { x.classList.toggle('on', x === b); });
        fit();
      });
    });
    var rl = $('[data-rl]', right);
    if (rl) rl.addEventListener('click', function () { frame.src = withSC('/p/' + p.id + '/?t=' + Date.now()); });
  }

  function paintCode() {
    var right = $('#right');
    var p = S.project;
    var files = p.files || [];
    if (!files.length) {
      right.innerHTML = '<div class="rp"><div class="rphd"><span class="mini">代码</span></div>' +
        '<div class="empty2"><p>还没有文件，工程师正在写。</p></div></div>';
      return;
    }
    if (!S.file) {
      var first = files.filter(function (f) { return !f.dir && /\.html$/.test(f.path); })[0] || files.filter(function (f) { return !f.dir; })[0];
      S.file = first ? first.path : null;
    }
    var tree = files.map(function (f) {
      var pad = (f.path.split('/').length - 1) * 12;
      if (f.dir) {
        return '<div class="fnode dir" style="padding-left:' + (8 + pad) + 'px">▸ ' + esc(f.path.split('/').pop()) + '</div>';
      }
      return '<div class="fnode ' + (S.file === f.path ? 'on' : '') + '" data-f="' + esc(f.path) + '" style="padding-left:' + (12 + pad) + 'px">' +
        esc(f.path.split('/').pop()) + '<span class="fs">' + kb(f.size) + '</span></div>';
    }).join('');

    var total = files.filter(function (f) { return !f.dir; }).reduce(function (a, f) { return a + f.size; }, 0);
    right.innerHTML = '<div class="rp"><div class="rphd">' +
      '<span class="mini">' + files.filter(function (f) { return !f.dir; }).length + ' 个文件 · ' + kb(total) + '</span>' +
      '<span class="sp"></span>' +
      '<button class="btn btn-ghost btn-sm" data-cp="1">复制内容</button>' +
      '</div><div class="codeview"><div class="filetree" id="ftree">' + tree + '</div>' +
      '<div class="codebox" id="cbox"></div></div></div>';

    $$('[data-f]', right).forEach(function (el) {
      el.addEventListener('click', function () { S.file = el.getAttribute('data-f'); S.fileBody = null; paintCode(); });
    });
    var cp = $('[data-cp]', right);
    if (cp) cp.addEventListener('click', function () { if (S.fileBody != null) copy(S.fileBody); else toast('先选一个文件'); });

    var box = $('#cbox');
    box.innerHTML = '<div class="chd">' + esc(S.file || '') + '</div><pre style="padding:16px;color:var(--dim)">加载中…</pre>';
    if (S.fileBody != null) { renderCode(box); return; }
    api('/api/project/' + p.id + '/file?path=' + encodeURIComponent(S.file)).then(function (r) {
      if (!r.ok) { box.innerHTML = '<div class="chd">' + esc(S.file) + '</div><pre style="padding:16px;color:var(--bad)">读取失败</pre>'; return; }
      S.fileBody = r.data.body;
      renderCode(box);
    });
  }

  function renderCode(box) {
    var lines = String(S.fileBody || '').split('\n');
    var bytes = new Blob([S.fileBody || '']).size;
    var html = lines.map(function (l) {
      return '<span class="ln">' + (l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') || ' ') + '</span>';
    }).join('');
    box.innerHTML = '<div class="chd">' + esc(S.file) + '<span style="margin-left:auto">' + lines.length + ' 行 · ' +
      kb(bytes) + '</span></div><pre>' + html + '</pre>';
  }

  /* ---------- chat / actions ---------- */
  function bindChat() {
    var form = $('#chatForm');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#chatInput');
      var text = input.value.trim();
      if (!text) return;
      if (!S.project.run.done) { toast('等他把代码写完', 'err'); return; }
      input.value = '';
      input.disabled = true;
      api('/api/project/' + S.project.id + '/tweak', { method: 'POST', body: { text: text } }).then(function (r) {
        input.disabled = false;
        if (!r.ok) { toast(r.data.error || '没听懂', 'err'); input.value = text; return; }
        S.project = r.data.project;
        if (S.me) { S.me.credits = r.data.credits; paintCredits(); }
        S.termCount = -1;
        paintTop(); syncLog();
        if (S.panel === 'term') appendTerm();
        if (S.panel === 'preview') paintPreview();
        if (S.panel === 'code') { S.fileBody = null; paintCode(); }
        loadProjects();
        toast('已改：' + r.data.applied.join(' · '), 'ok');
      });
    });
  }

  function doPublish() {
    api('/api/project/' + S.project.id + '/publish', { method: 'POST' }).then(function (r) {
      if (!r.ok) { toast(r.data.error || '发布失败', 'err'); return; }
      S.project.published = Date.now();
      toast('已上线：' + location.origin + r.data.path, 'ok');
      paintTop(); loadProjects();
      if (S.panel === 'preview') paintPreview();
    });
  }

  function doUndo() {
    api('/api/project/' + S.project.id + '/undo', { method: 'POST' }).then(function (r) {
      if (!r.ok) { toast(r.data.error || '撤销失败', 'err'); return; }
      S.project = r.data.project;
      S.termCount = -1; S.fileBody = null;
      paintTop(); syncLog();
      if (S.panel === 'term') appendTerm();
      if (S.panel === 'preview') paintPreview();
      if (S.panel === 'code') paintCode();
      toast('已撤销', 'ok');
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    paintCredits();
    var qp = new URLSearchParams(location.search).get('p');
    var m = location.hash.match(/#\/p\/([\w]+)/);
    Promise.all([loadMe(), loadProjects()]).then(function () {
      var id = qp || (m && m[1]);
      if (id) openProject(id); else { S.newMode = true; render(); }
    });
    $('#newBtn').addEventListener('click', function () { stopPoll(); S.project = null; S.newMode = true; render(); closeSide(); setTimeout(function () { var t = $('#idea2'); if (t) t.focus(); }, 60); });
    $('#menuBtn') && $('#menuBtn').addEventListener('click', function () {
      var sd = $('#side');
      var on = sd.classList.toggle('open');
      this.style.visibility = on ? 'hidden' : '';
    });
    var cs = $('#closeSide');
    if (window.innerWidth <= 1080) cs.style.display = 'block';
    cs.addEventListener('click', function () { closeSide(); });
    window.addEventListener('resize', function () { if (S.fit) S.fit(); });
    window.addEventListener('hashchange', function () {
      var mm = location.hash.match(/#\/p\/([\w]+)/);
      if (mm && (!S.project || S.project.id !== mm[1])) openProject(mm[1]);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
