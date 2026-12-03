'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const store = require('./lib/store');
const content = require('./lib/content');
const pipeline = require('./lib/pipeline');
const scaffold = require('./lib/scaffold');
const sh = require('./lib/exec');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const WS_ROOT = path.join(store.DATA_DIR, 'workspaces');

const COST = { build: 40, tweak: 5 };
const DAILY = 120;
const CAP = 240;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/* ---------------- helpers ---------------- */

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

function workspace(req, res) {
  const db = store.get();
  const cookies = parseCookies(req);
  let id = cookies.cv_ws;
  let w = id && db.workspaces[id];
  if (!w) {
    id = 'ws_' + crypto.randomBytes(6).toString('hex');
    w = db.workspaces[id] = { id, credits: CAP, day: today(), builds: 0, createdAt: Date.now() };
    res.setHeader('Set-Cookie', `cv_ws=${id}; Path=/; Max-Age=31536000; SameSite=Lax`);
    store.save();
  }
  if (w.day !== today()) {
    w.credits = Math.min(CAP, w.credits + DAILY);
    w.day = today();
    store.save();
  }
  return w;
}

function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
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

function shortId() { return crypto.randomBytes(3).toString('hex'); }

function uniqueSlug(base) {
  const db = store.get();
  let slug = base || 'site';
  let i = 1;
  while (db.projects.some((p) => p.slug === slug)) slug = base + '-' + (++i);
  return slug;
}

function wsDirFor(id) { return path.join(WS_ROOT, id); }

function createProject(input) {
  const idea = String(input.idea || '').trim().slice(0, 300);
  if (!idea) return null;
  const db = store.get();
  const site = content.build(idea, {
    industry: input.industry || '',
    brand: input.brand || '',
    style: input.style || '',
  });
  site.accent = content.accentFor(site.seed);

  const id = 'pj_' + Date.now().toString(36) + shortId();
  const dir = wsDirFor(id);
  fs.mkdirSync(dir, { recursive: true });

  const project = {
    id,
    slug: uniqueSlug(site.slug),
    idea,
    site,
    run: pipeline.createRun(site),
    term: [],
    notes: [],
    history: [],
    published: null,
    views: 0,
    createdAt: Date.now(),
    ws: null,
  };
  pipeline.term(project, 'note', '会话开始 · ' + site.brand + ' / ' + site.domainLabel);

  db.projects.unshift(project);
  db.counters.builds = (db.counters.builds || 0) + 1;
  store.save();
  return project;
}

function fileTree(id) {
  const dir = wsDirFor(id);
  if (!fs.existsSync(dir)) return [];
  return sh.tree(dir);
}

function indexSize(id) {
  try { return fs.statSync(path.join(wsDirFor(id), 'index.html')).size; } catch (e) { return 0; }
}

function publicProject(p) {
  const dir = wsDirFor(p.id);
  const v = pipeline.view(p);
  return {
    id: p.id,
    slug: p.slug,
    idea: p.idea,
    brand: p.site.brand,
    domainLabel: p.site.domainLabel,
    headline: p.site.headline,
    style: p.site.style,
    accent: p.site.accent,
    createdAt: p.createdAt,
    run: v,
    term: p.term.map((x) => ({ kind: x.kind, text: x.text })),
    notes: p.notes || [],
    files: v.execIdx > 0 ? fileTree(p.id) : [],
    indexBytes: indexSize(p.id),
    published: p.published,
    views: p.views,
    historyCount: p.history.length,
  };
}

function summary(p) {
  const done = p.run.execIdx >= p.run.steps.length;
  return {
    id: p.id,
    slug: p.slug,
    brand: p.site.brand,
    headline: p.site.headline,
    domainLabel: p.site.domainLabel,
    createdAt: p.createdAt,
    done,
    published: p.published,
    views: p.views,
    accent: p.site.accent,
  };
}

/* ---------------- static ---------------- */

/* 注意：线上网关会用 ?sharecode= 校验后把它剥掉，再由 Cookie 放行；
   这里拿不到凭证，所以静态资源凭证由页面内的内联脚本补（见 public/index.html、app.html）。 */
function serveFile(res, file, type) {
  fs.readFile(file, (err, buf) => {
    if (err) { send(res, 404, 'Not found', 'text/plain; charset=utf-8'); return; }
    const isHtml = /\.html?$/i.test(file);
    res.writeHead(200, {
      'Content-Type': type || MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': isHtml ? 'no-store' : 'public, max-age=120',
    });
    res.end(buf);
  });
}

function serveWorkspace(res, project, rest) {
  const dir = wsDirFor(project.id);
  let rel = decodeURIComponent(rest || '').replace(/^\/+/, '');
  if (!rel) rel = 'index.html';
  const full = path.resolve(dir, rel);
  if (!full.startsWith(path.resolve(dir))) { send(res, 403, 'Forbidden', 'text/plain'); return; }
  if (fs.existsSync(full) && fs.statSync(full).isDirectory()) {
    const idx = path.join(full, 'index.html');
    if (fs.existsSync(idx)) { serveFile(res, idx); return; }
  }
  if (!fs.existsSync(full)) {
    // allow /p/<id>/ to resolve to index.html
    const idx = path.join(dir, 'index.html');
    if (fs.existsSync(idx) && !path.extname(rel)) { serveFile(res, idx); return; }
    send(res, 404, renderNotFound(), 'text/html; charset=utf-8');
    return;
  }
  serveFile(res, full);
}

/* ---------------- router ---------------- */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const p = url.pathname;
  const db = store.get();

  try {
    if (req.method === 'OPTIONS') { send(res, 204, ''); return; }
    if (p === '/healthz') { send(res, 200, { ok: true, ts: Date.now() }); return; }

    /* pages */
    if (p === '/' || p === '/index.html') { serveFile(res, path.join(PUBLIC, 'index.html')); return; }
    if (p === '/app' || p === '/app/') { serveFile(res, path.join(PUBLIC, 'app.html')); return; }
    if (p === '/favicon.svg') { serveFile(res, path.join(PUBLIC, 'favicon.svg'), 'image/svg+xml'); return; }
    if (p.startsWith('/css/') || p.startsWith('/js/') || p.startsWith('/img/')) {
      const file = path.join(PUBLIC, p);
      if (!file.startsWith(PUBLIC)) { send(res, 403, 'Forbidden'); return; }
      serveFile(res, file);
      return;
    }

    /* published site */
    if (p.startsWith('/s/')) {
      const rest = p.slice(3);
      const slug = rest.split('/')[0];
      const proj = db.projects.find((x) => x.slug === slug && x.published);
      if (!proj) { send(res, 404, renderNotFound(), 'text/html; charset=utf-8'); return; }
      if (!/\/$/.test(rest) && !path.extname(rest)) {
        res.writeHead(302, { Location: '/s/' + slug + '/' + url.search });
        res.end();
        return;
      }
      proj.views = (proj.views || 0) + 1;
      store.save();
      pipeline.term(proj, 'http', 'GET /s/' + slug + '/' + (rest.split('/').slice(1).join('/') || 'index.html') + '  200');
      serveWorkspace(res, proj, rest.split('/').slice(1).join('/'));
      return;
    }

    /* live preview of the working directory */
    if (p.startsWith('/p/')) {
      const rest = p.slice(3);
      const id = rest.split('/')[0];
      const proj = db.projects.find((x) => x.id === id);
      if (!proj) { send(res, 404, 'preview not found', 'text/plain'); return; }
      pipeline.advance(proj, wsDirFor(proj.id), Date.now());
      if (!/\/$/.test(rest) && !path.extname(rest)) {
        res.writeHead(302, { Location: '/p/' + id + '/' + url.search });
        res.end();
        return;
      }
      const sub = rest.split('/').slice(1).join('/');
      pipeline.term(proj, 'http', 'GET /' + (sub || 'index.html') + '  200');
      serveWorkspace(res, proj, sub);
      return;
    }

    /* API */
    if (p === '/api/me') {
      const w = workspace(req, res);
      send(res, 200, { credits: w.credits, cap: CAP, daily: DAILY, cost: COST, builds: w.builds || 0 });
      return;
    }

    if (p === '/api/stats') {
      send(res, 200, {
        projects: db.projects.length,
        sites: db.projects.filter((x) => x.published).length,
        builds: db.counters.builds || 0,
        views: db.projects.reduce((a, x) => a + (x.views || 0), 0),
        steps: db.projects[0] ? db.projects[0].run.steps.length : 18,
        seconds: db.projects[0] ? (db.projects[0].run.total / 1000).toFixed(1) : '12.5',
      });
      return;
    }

    if (p === '/api/showcase') {
      const list = db.projects.filter((x) => x.published).slice(0, 6).map((x) => ({
        slug: x.slug,
        brand: x.site.brand,
        headline: x.site.headline,
        domainLabel: x.site.domainLabel,
        views: x.views || 0,
      }));
      send(res, 200, { list });
      return;
    }

    if (p === '/api/projects' && req.method === 'GET') {
      workspace(req, res);
      send(res, 200, { projects: db.projects.slice(0, 40).map(summary) });
      return;
    }

    if (p === '/api/projects' && req.method === 'POST') {
      const w = workspace(req, res);
      const body = await readBody(req);
      if (!String(body.idea || '').trim()) { send(res, 400, { error: '请先用一句话描述你想做的东西' }); return; }
      if (w.credits < COST.build) {
        send(res, 402, { error: `积分不足，构建需要 ${COST.build} 积分。明天会补充 ${DAILY} 点。`, credits: w.credits });
        return;
      }
      const proj = createProject(body);
      if (!proj) { send(res, 400, { error: '想法太短了，再多写几个字' }); return; }
      w.credits -= COST.build;
      w.builds = (w.builds || 0) + 1;
      proj.ws = w.id;
      store.save();
      send(res, 201, { id: proj.id, credits: w.credits });
      return;
    }

    const m = p.match(/^\/api\/project\/([a-zA-Z0-9_]+)(?:\/([a-z]+))?$/);
    if (m) {
      const proj = db.projects.find((x) => x.id === m[1]);
      if (!proj) { send(res, 404, { error: '项目不存在' }); return; }
      const action = m[2];
      const w = workspace(req, res);
      const dir = wsDirFor(proj.id);

      if (!action && req.method === 'GET') {
        pipeline.advance(proj, dir, Date.now());
        store.save();
        send(res, 200, { project: publicProject(proj) });
        return;
      }

      if (!action && req.method === 'DELETE') {
        const i = db.projects.indexOf(proj);
        if (i >= 0) db.projects.splice(i, 1);
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
        store.save();
        send(res, 200, { ok: true });
        return;
      }

      if (action === 'file' && req.method === 'GET') {
        const rel = String(url.searchParams.get('path') || '');
        const full = path.resolve(dir, rel);
        if (!full.startsWith(path.resolve(dir)) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
          send(res, 404, { error: '文件不存在' });
          return;
        }
        const stat = fs.statSync(full);
        const body = fs.readFileSync(full, 'utf8');
        send(res, 200, { path: rel, size: stat.size, body: body.slice(0, 200000) });
        return;
      }

      if (action === 'publish' && req.method === 'POST') {
        pipeline.advance(proj, dir, Date.now());
        if (proj.run.execIdx < proj.run.steps.length) { send(res, 409, { error: '还在写代码，等一下' }); return; }
        if (!proj.published) {
          proj.published = Date.now();
          db.counters.sites = (db.counters.sites || 0) + 1;
          pipeline.term(proj, 'note', '已发布 → /s/' + proj.slug + '/');
          store.save();
        }
        send(res, 200, { slug: proj.slug, path: '/s/' + proj.slug + '/' });
        return;
      }

      if (action === 'tweak' && req.method === 'POST') {
        const body = await readBody(req);
        const text = String(body.text || '').trim();
        if (!text) { send(res, 400, { error: '说说你想改哪里' }); return; }
        pipeline.advance(proj, dir, Date.now());
        if (proj.run.execIdx < proj.run.steps.length) { send(res, 409, { error: '先把代码写完再说' }); return; }
        if (w.credits < COST.tweak) { send(res, 402, { error: `单次修改需要 ${COST.tweak} 积分`, credits: w.credits }); return; }

        const ops = pipeline.parseTweak(text);
        if (!ops.length) {
          send(res, 422, { error: '这句我没解析出可执行的改动。能听懂的是：「换成青色」「改成浅色」「标题再短一点」「标题改成 XXX」「品牌名改成 XXX」' });
          return;
        }

        // snapshot before mutating, so undo is real
        const snap = { at: Date.now(), note: text, site: JSON.parse(JSON.stringify(proj.site)), files: {} };
        for (const f of Object.keys(scaffold.buildFiles(proj.site))) {
          try { snap.files[f] = fs.readFileSync(path.join(dir, f), 'utf8'); } catch (e) { /* missing */ }
        }
        proj.history.push(snap);
        if (proj.history.length > 6) proj.history.shift();

        pipeline.term(proj, 'say', '收到：' + text);
        proj.notes.push({ role: 'user', text: text, at: Date.now() });
        const applied = [];
        const touched = new Set();

        for (const op of ops) {
          if (op.op === 'accent') {
            proj.site.accent = op.value;
            touched.add('assets/styles.css');
            applied.push('主色 → ' + op.value);
          } else if (op.op === 'style') {
            proj.site.style = op.value;
            touched.add('assets/styles.css');
            touched.add('index.html');
            applied.push('风格 → ' + op.value);
          } else if (op.op === 'headline') {
            proj.site.headline = op.value;
            touched.add('index.html');
            touched.add('content/site.json');
            applied.push('主标题 → ' + op.value);
          } else if (op.op === 'brand') {
            proj.site.brand = op.value;
            proj.site.slug = content.slugify(op.value);
            touched.add('index.html');
            touched.add('content/site.json');
            touched.add('README.md');
            applied.push('品牌名 → ' + op.value);
          } else if (op.op === 'headlineShort' || op.op === 'headlineLong') {
            const before = proj.site.headline || '';
            const next = op.op === 'headlineShort'
              ? pipeline.shortenHeadline(before)
              : pipeline.lengthenHeadline(before);
            if (next && next !== before) {
              proj.site.headline = next;
              touched.add('index.html');
              touched.add('content/site.json');
              applied.push('主标题 → ' + next);
            }
          }
        }

        if (!applied.length) {
          proj.history.pop();
          proj.notes.push({
            role: 'agent',
            text: '这版已经就是你要的样子了，我没有再改文件，也不扣积分。',
            at: Date.now(),
          });
          store.save();
          send(res, 200, { applied, project: publicProject(proj), credits: w.credits });
          return;
        }

        const files = scaffold.buildFiles(proj.site);
        for (const f of touched) {
          if (!files[f]) continue;
          const before = snap.files[f] || '';
          fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
          fs.writeFileSync(path.join(dir, f), files[f], 'utf8');
          const d = diffStat(before, files[f]);
          pipeline.term(proj, 'meta', 'patch  ' + f + '  +' + d.add + ' -' + d.del);
        }
        if (touched.has('assets/styles.css')) {
          const res2 = sh.run(dir, 'grep -n "--ac:" assets/styles.css');
          pipeline.term(proj, 'cmd', 'grep -n "--ac:" assets/styles.css');
          if (res2.out) pipeline.term(proj, 'out', res2.out);
        }
        pipeline.term(proj, 'done', '改完了，预览已经是最新版本。');
        proj.notes.push({
          role: 'agent',
          text: '改好了：' + applied.join('；') + '。改了 ' + touched.size + ' 个文件，右侧预览已重新加载。',
          at: Date.now(),
        });

        w.credits -= COST.tweak;
        db.counters.tweaks = (db.counters.tweaks || 0) + 1;
        store.save();
        send(res, 200, { applied, project: publicProject(proj), credits: w.credits });
        return;
      }

      if (action === 'undo' && req.method === 'POST') {
        if (!proj.history.length) { send(res, 400, { error: '没有可以撤销的修改' }); return; }
        const snap = proj.history.pop();
        proj.site = snap.site;
        for (const f of Object.keys(snap.files)) {
          fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
          fs.writeFileSync(path.join(dir, f), snap.files[f], 'utf8');
        }
        pipeline.term(proj, 'meta', 'revert  回到「' + String(snap.note).slice(0, 30) + '」之前');
        proj.notes.push({ role: 'agent', text: '已撤销上一步：' + String(snap.note).slice(0, 40) + '。文件恢复到修改前的版本。', at: Date.now() });
        store.save();
        send(res, 200, { project: publicProject(proj) });
        return;
      }

      send(res, 405, { error: '不支持的请求' });
      return;
    }

    send(res, 404, 'Not found', 'text/plain; charset=utf-8');
  } catch (e) {
    console.error('[error]', (e && e.stack) || e);
    send(res, 500, { error: '服务端出错了：' + (e && e.message ? e.message : 'unknown') });
  }
});

function diffStat(a, b) {
  const al = String(a).split('\n');
  const bl = String(b).split('\n');
  let add = 0;
  let del = 0;
  const max = Math.max(al.length, bl.length);
  for (let i = 0; i < max; i++) {
    if (al[i] === bl[i]) continue;
    if (al[i] !== undefined) del++;
    if (bl[i] !== undefined) add++;
  }
  return { add, del };
}

function renderNotFound() {
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>页面不存在</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08080c;color:#f6f6f9;font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;text-align:center;padding:24px}
h1{font-size:56px;margin:0 0 8px;background:linear-gradient(135deg,#7c5cff,#22d3ee);-webkit-background-clip:text;background-clip:text;color:transparent}
p{color:#9a9aab}a{display:inline-block;margin-top:20px;color:#fff;background:#7c5cff;padding:10px 20px;border-radius:10px;text-decoration:none}</style></head>
<body><div><h1>404</h1><p>这个站点还没有发布，或者链接已经不在了。</p><a href="/">回到 Covalent</a></div></body></html>`;
}

fs.mkdirSync(WS_ROOT, { recursive: true });
server.listen(PORT, '0.0.0.0', () => {
  console.log('Covalent listening on http://0.0.0.0:' + PORT);
  store.get();
});
