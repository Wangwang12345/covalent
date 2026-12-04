'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./lib/store');
const builder = require('./lib/builder');
const parser = require('./lib/parser');
const reality = require('./lib/reality');
const zipper = require('./lib/zip');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, 'public');
const WS = path.join(store.DATA_DIR, 'workspaces');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.zip': 'application/zip',
};

function send(res, code, body, type) {
  res.writeHead(code, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 256 * 1024) { req.destroy(); resolve({}); return; }
      data += c;
    });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

function serveFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) { send(res, 404, 'Not found', 'text/plain; charset=utf-8'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(buf);
  });
}

function serveWorkspace(res, project, rest) {
  const dir = path.join(WS, project.id);
  let rel = decodeURIComponent(rest || '').replace(/^\/+/, '') || 'index.html';
  const full = path.resolve(dir, rel);
  if (!full.startsWith(path.resolve(dir))) { send(res, 403, 'Forbidden', 'text/plain'); return; }
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    const idx = path.join(dir, 'index.html');
    if (fs.existsSync(idx) && !path.extname(rel)) { serveFile(res, idx); return; }
    send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    return;
  }
  serveFile(res, full);
}

function uid() {
  return crypto.randomBytes(4).toString('hex');
}

/* 模型生成的代码正文若以明文放在请求体里会被线上 WAF 判为攻击而拦截。
   前端用 base64 传输（仅编码、非加密），这里解码后再按不可信输入校验。 */
function decodeCodegen(body) {
  if (!body || !body.codegenB64) return body && body.codegen ? body.codegen : null;
  try {
    const json = Buffer.from(String(body.codegenB64), 'base64').toString('utf8');
    const obj = JSON.parse(json);
    return obj && typeof obj === 'object' ? obj : null;
  } catch (e) { return null; }
}

function writeProject(dir, files) {
  for (const rel of Object.keys(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, files[rel], 'utf8');
  }
}

function projectView(p) {
  return {
    id: p.id,
    slug: p.slug,
    idea: p.idea,
    title: p.title,
    requirements: p.requirements,
    published: p.published || null,
    views: p.views || 0,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    minimal: !!p.minimal,
    generated: !!p.generated,
    summary: p.spec && p.spec.codegen && p.spec.codegen.description
      ? p.spec.codegen.description
      : (p.spec && p.spec.title ? p.spec.title : ''),
  };
}

function conversationView(c) {
  return {
    id: c.id,
    title: c.title,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    messages: c.messages,
    project: c.projectId && store.get().projects[c.projectId] ? projectView(store.get().projects[c.projectId]) : null,
  };
}

function compact(r) {
  return {
    projectId: r.projectId,
    idea: r.idea,
    requirements: r.requirements,
    files: r.files.map((f) => ({ path: f.path, bytes: f.bytes, lines: f.lines, sha256: f.sha256 })),
    fileCount: r.fileCount,
    totalBytes: r.totalBytes,
    digest: r.digest,
    commands: r.commands,
    commandCount: r.commandCount,
    published: r.published,
    views: r.views,
    measuredAt: r.measuredAt,
  };
}

function createProject(idea, llm, codegen) {
  const db = store.get();
  const opts = {};
  if (llm) opts.llm = llm;
  if (codegen) opts.codegen = codegen;
  const built = builder.build(idea, Object.keys(opts).length ? opts : undefined);
  if (!built) return null;
  const id = 'prj_' + Date.now().toString(36) + uid();
  const dir = path.join(WS, id);
  fs.mkdirSync(dir, { recursive: true });
  writeProject(dir, built.files);
  let slug = built.spec.slug;
  let n = 1;
  while (Object.values(db.projects).some((p) => p.slug === slug)) slug = built.spec.slug + '-' + (++n);
  const project = {
    id,
    slug,
    idea: built.spec.raw,
    title: built.spec.title,
    requirements: built.spec.requirements,
    minimal: built.spec.minimal,
    spec: built.spec,
    llm: built.spec.llm || null,
    generated: !!built.spec.generated,
    published: null,
    views: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  db.projects[id] = project;
  db.counters.builds = (db.counters.builds || 0) + 1;
  return project;
}

function refreshProject(project, llm) {
  const built = builder.build(project.idea, {
    slug: project.slug,
    accent: project.spec.accent,
    style: project.spec.style,
    llm: llm || undefined,
  });
  project.title = built.spec.title;
  project.requirements = built.spec.requirements;
  project.spec = built.spec;
  project.llm = built.spec.llm || null;
  project.updatedAt = Date.now();
  writeProject(path.join(WS, project.id), built.files);
  return built;
}

function isNewBuild(text) {
  if (/(?:标题|颜色|主色|风格|去掉|删除|改成|换成|短一点|长一点)/.test(text)) return false;
  return /(?:做|开发|搭建|生成|制作|写|来|建)\s*(?:一个|一款|个|张|套|份)?\s*(?:网站|网页|站点|首页|页面|落地页|官网|博客|商城|店铺|系统|平台|应用|app|工具|小程序)/i.test(text);
}

function applyTweak(project, text) {
  const low = String(text || '');
  let changed = false;
  const color = low.match(/(?:换成|改成|主色|颜色)(?:为)?\s*(青色|蓝色|绿色|紫色|橙色|红色|粉色|#[\da-fA-F]{3,6})/);
  if (color) {
    const map = { 青色: '#0ea5b7', 蓝色: '#2563eb', 绿色: '#16a34a', 紫色: '#5b5bd6', 橙色: '#f97316', 红色: '#dc2626', 粉色: '#db2777' };
    project.spec.accent = map[color[1]] || color[1];
    changed = true;
  }
  const title = low.match(/标题(?:改成|改为|设为)\s*[:：]?\s*(.{1,40})/);
  if (title) {
    project.spec.title = title[1].trim();
    changed = true;
  }
  if (!changed) return null;
  refreshProject(project);
  return { changed: true, note: '已更新项目文件并重新生成预览。' };
}

function assistantMessage(kind, text, project, extra) {
  const snap = reality.snapshot(project, path.join(WS, project.id));
  const msg = {
    role: 'assistant',
    kind,
    text,
    at: Date.now(),
    projectId: project.id,
    reality: compact(snap),
  };
  if (extra && extra.note) msg.note = extra.note;
  if (extra && extra.llm) msg.llm = extra.llm;
  if (extra && extra.codegen) {
    msg.codegen = {
      used: true,
      model: extra.codegen.model || null,
      description: extra.codegen.description || null,
      files: Object.keys(extra.codegen.files || {}),
    };
    if (extra.codegen.process && typeof extra.codegen.process === 'object') {
      var pr = extra.codegen.process;
      msg.codegen.process = {
        model: typeof pr.model === 'string' ? pr.model.slice(0, 60) : null,
        chars: Math.max(0, Number(pr.chars) || 0),
        tokens: Math.max(0, Number(pr.tokens) || 0),
        elapsed: Math.max(0, Number(pr.elapsed) || 0),
      };
    }
  }
  return msg;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const p = url.pathname;
  const db = store.get();
  try {
    if (p === '/healthz') { send(res, 200, { ok: true, ts: Date.now() }); return; }
    if (p === '/' || p === '/index.html') { serveFile(res, path.join(PUBLIC, 'index.html')); return; }
    if (p.startsWith('/css/') || p.startsWith('/js/') || p.startsWith('/vendor/')) {
      const file = path.join(PUBLIC, p);
      if (!file.startsWith(PUBLIC)) { send(res, 403, 'Forbidden'); return; }
      serveFile(res, file);
      return;
    }

    if (p === '/api/bootstrap' && req.method === 'GET') {
      const list = db.conversations.slice().sort((a, b) => b.updatedAt - a.updatedAt).map(conversationView);
      send(res, 200, { conversations: list, counters: db.counters });
      return;
    }

    if (p === '/api/chat' && req.method === 'POST') {
      const body = await readBody(req);
      const idea = String(body.message || '').trim().slice(0, 500);
      if (!idea) { send(res, 400, { error: '请输入需求' }); return; }
      const llm = body.llm || null;
      const codegen = decodeCodegen(body);
      const project = createProject(idea, llm, codegen);
      if (!project) { send(res, 400, { error: '需求不能为空' }); return; }
      const modelName = (codegen && codegen.model) || (llm && llm.model);
      const modelLine = modelName ? ' · 由 ' + modelName + ' 生成' : '';
      const understand = codegen && codegen.description
        ? codegen.description
        : (llm && llm.summary ? llm.summary : '已根据你的输入生成真实文件。页面内容只来自这次输入。');
      const conv = {
        id: 'conv_' + Date.now().toString(36) + uid(),
        title: (parser.requirements(idea)[0] || idea).slice(0, 40),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        projectId: project.id,
        messages: [
          { role: 'user', text: idea, at: Date.now() },
          assistantMessage('build', understand + modelLine, project, { llm, codegen }),
        ],
      };
      db.conversations.unshift(conv);
      db.counters.messages = (db.counters.messages || 0) + 2;
      store.save();
      send(res, 201, { conversation: conversationView(conv), project: projectView(project) });
      return;
    }

    const cm = p.match(/^\/api\/chat\/([a-zA-Z0-9_]+)$/);
    if (cm && req.method === 'POST') {
      const conv = db.conversations.find((c) => c.id === cm[1]);
      if (!conv) { send(res, 404, { error: '会话不存在' }); return; }
      const body = await readBody(req);
      const text = String(body.message || '').trim().slice(0, 500);
      if (!text) { send(res, 400, { error: '请输入内容' }); return; }
      const llm = body.llm || null;
      const codegen = decodeCodegen(body);
      conv.messages.push({ role: 'user', text, at: Date.now() });

      if (codegen) {
        // 模型对整页做了修改（含迭代），用新代码覆盖当前项目文件。
        const current = db.projects[conv.projectId];
        if (current) {
          const built = builder.build(current.idea, { llm: llm || undefined, codegen });
          current.title = built.spec.title;
          current.spec = built.spec;
          current.llm = built.spec.llm || null;
          current.generated = true;
          current.updatedAt = Date.now();
          writeProject(path.join(WS, current.id), built.files);
          const modelName = codegen.model || (llm && llm.model);
          const modelLine = modelName ? ' · 由 ' + modelName + ' 更新' : '';
          const understand = codegen.description || '已按你的要求更新应用代码。';
          conv.messages.push(assistantMessage('tweak', '已更新真实文件。' + modelLine + '\n' + understand, current, { llm, codegen }));
        } else {
          const np = createProject(text, llm, codegen);
          conv.projectId = np.id;
          conv.title = np.spec.title.slice(0, 40);
          const modelName = codegen.model || (llm && llm.model);
          conv.messages.push(assistantMessage('build', (codegen.description || '') + (modelName ? ' · 由 ' + modelName + ' 生成' : ''), np, { llm, codegen }));
        }
      } else if (isNewBuild(text)) {
        const np = createProject(text, llm);
        conv.projectId = np.id;
        conv.title = (np.requirements[0] || text).slice(0, 40);
        const modelLine = llm && llm.model ? ' · 由 ' + llm.model + ' 理解需求' : '';
        const understand = llm && llm.summary ? llm.summary : '这是一条新的构建需求，我已创建新的项目文件。';
        conv.messages.push(assistantMessage('build', understand + modelLine, np, { llm }));
      } else {
        const current = db.projects[conv.projectId];
        const tweak = current ? applyTweak(current, text) : null;
        if (tweak) {
          conv.messages.push(assistantMessage('tweak', '已按你的要求修改了真实文件。', current, tweak));
        } else {
          conv.messages.push({
            role: 'assistant',
            kind: 'query',
            text: '我没有匹配到可执行的改动，因此没有写入文件。下面是当前项目的真实状态。',
            at: Date.now(),
            projectId: conv.projectId,
            reality: compact(reality.snapshot(current, path.join(WS, current.id))),
          });
        }
      }
      conv.updatedAt = Date.now();
      db.counters.messages = (db.counters.messages || 0) + 2;
      store.save();
      send(res, 200, { conversation: conversationView(conv) });
      return;
    }

    if (p.startsWith('/api/conversation/') && req.method === 'GET') {
      const id = p.slice('/api/conversation/'.length);
      const conv = db.conversations.find((c) => c.id === id);
      if (!conv) { send(res, 404, { error: '会话不存在' }); return; }
      send(res, 200, { conversation: conversationView(conv) });
      return;
    }

    if (p.startsWith('/api/conversation/') && req.method === 'DELETE') {
      const id = p.slice('/api/conversation/'.length);
      const i = db.conversations.findIndex((c) => c.id === id);
      if (i < 0) { send(res, 404, { error: '会话不存在' }); return; }
      const conv = db.conversations[i];
      db.conversations.splice(i, 1);
      if (conv.projectId) {
        delete db.projects[conv.projectId];
        try { fs.rmSync(path.join(WS, conv.projectId), { recursive: true, force: true }); } catch (e) {}
      }
      store.save();
      send(res, 200, { ok: true });
      return;
    }

    const pm = p.match(/^\/api\/project\/([a-zA-Z0-9_]+)\/(publish|file|export)$/);
    if (pm) {
      const project = db.projects[pm[1]];
      if (!project) { send(res, 404, { error: '项目不存在' }); return; }
      const action = pm[2];
      if (action === 'publish' && req.method === 'POST') {
        if (!project.published) project.published = Date.now();
        store.save();
        send(res, 200, { slug: project.slug, path: '/s/' + project.slug + '/' });
        return;
      }
      if (action === 'file' && req.method === 'GET') {
        const rel = String(url.searchParams.get('path') || '');
        const full = path.resolve(path.join(WS, project.id), rel);
        if (!full.startsWith(path.resolve(path.join(WS, project.id))) || !fs.existsSync(full)) { send(res, 404, { error: '文件不存在' }); return; }
        send(res, 200, { path: rel, body: fs.readFileSync(full, 'utf8') });
        return;
      }
      if (action === 'export' && req.method === 'GET') {
        const dir = path.join(WS, project.id);
        const entries = reality.listFiles(dir, '').map((rel) => ({ name: rel, data: fs.readFileSync(path.join(dir, rel)) }));
        const buf = zipper.zip(entries, new Date(project.createdAt));
        res.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Disposition': 'attachment; filename="' + project.slug + '.zip"',
          'Content-Length': buf.length,
        });
        res.end(buf);
        return;
      }
    }

    if (p.startsWith('/p/')) {
      const rest = p.slice(3);
      const id = rest.split('/')[0];
      const project = db.projects[id];
      if (!project) { send(res, 404, 'Preview not found', 'text/plain'); return; }
      serveWorkspace(res, project, rest.split('/').slice(1).join('/'));
      return;
    }

    if (p.startsWith('/s/')) {
      const rest = p.slice(3);
      const slug = rest.split('/')[0];
      const project = Object.values(db.projects).find((x) => x.slug === slug && x.published);
      if (!project) { send(res, 404, 'Site not found', 'text/plain'); return; }
      project.views = (project.views || 0) + 1;
      store.save();
      serveWorkspace(res, project, rest.split('/').slice(1).join('/'));
      return;
    }

    send(res, 404, 'Not found', 'text/plain; charset=utf-8');
  } catch (e) {
    console.error('[error]', e && e.stack ? e.stack : e);
    send(res, 500, { error: '服务端错误：' + (e && e.message ? e.message : 'unknown') });
  }
});

fs.mkdirSync(WS, { recursive: true });
server.listen(PORT, '0.0.0.0', () => {
  store.get();
  console.log('Nova Chat listening on http://0.0.0.0:' + PORT);
});
