'use strict';
const BASE = process.env.BASE || 'http://127.0.0.1:3300';
const SHARE = process.env.SHARECODE || '';
const http = require(BASE.startsWith('https:') ? 'https' : 'http');

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = {};
    if (data) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(data); }
    const target = BASE + path + (SHARE ? (path.includes('?') ? '&' : '?') + 'sharecode=' + encodeURIComponent(SHARE) : '');
    const r = http.request(target, { method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        let json;
        try { json = JSON.parse(buf.toString('utf8')); } catch (e) { json = { raw: buf.toString('utf8') }; }
        resolve({ status: res.statusCode, data: json, buf, text: buf.toString('utf8') });
      });
    });
    r.setTimeout(15000, () => r.destroy(new Error('timeout')));
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  const out = { checks: {}, errors: [] };
  let convId = '';
  try {
    const health = await req('GET', '/healthz');
    out.checks.health = health.status === 200;

    const page = await req('GET', '/');
    out.checks.page = page.status === 200 && page.text.includes('需求对话工作台') && page.text.includes('id="input"');

    const css = await req('GET', '/css/app.css');
    const js = await req('GET', '/js/app.js');
    out.checks.assets = css.status === 200 && css.buf.length > 5000 && js.status === 200 && js.buf.length > 8000;

    const built = await req('POST', '/api/chat', { message: '开发一个 hello world 简洁页面，不需要其他功能' });
    out.checks.build = built.status === 201;
    convId = built.data.conversation && built.data.conversation.id;
    const snap = built.data.conversation && built.data.conversation.messages[1].reality;
    out.checks.files = snap && snap.fileCount === 6;
    out.checks.requirements = snap && snap.requirements.length > 0;
    out.checks.commands = snap && snap.commandCount === 4;

    const loaded = await req('GET', '/api/conversation/' + convId);
    out.checks.persisted = loaded.status === 200 && loaded.data.conversation.messages.length === 2;

    const preview = await req('GET', '/p/' + built.data.project.id + '/');
    out.checks.preview = preview.status === 200 && preview.text.includes('Hello, world') && !preview.text.includes('团队版');

    const before = snap && snap.digest;
    const tweaked = await req('POST', '/api/chat/' + convId, { message: '标题改成 你好，世界' });
    const after = tweaked.data.conversation && tweaked.data.conversation.messages.slice(-1)[0].reality;
    out.checks.tweak = tweaked.status === 200 && after && after.digest !== before;

    const query = await req('POST', '/api/chat/' + convId, { message: '现在有哪些文件' });
    out.checks.query = query.status === 200 && query.data.conversation.messages.slice(-1)[0].kind === 'query';

    const published = await req('POST', '/api/project/' + built.data.project.id + '/publish', {});
    out.checks.publish = published.status === 200 && published.data.path.startsWith('/s/');

    const site = await req('GET', published.data.path);
    out.checks.site = site.status === 200 && site.text.includes('Hello, world');

    const zip = await req('GET', '/api/project/' + built.data.project.id + '/export');
    out.checks.export = zip.status === 200 && zip.buf.length > 1000 && zip.buf.slice(0, 2).toString() === 'PK';
  } catch (e) {
    out.errors.push(e.stack || String(e));
  } finally {
    if (convId) { try { await req('DELETE', '/api/conversation/' + convId); } catch (e) { out.errors.push('cleanup: ' + e.message); } }
  }
  out.pass = !out.errors.length && Object.values(out.checks).every(Boolean);
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.pass ? 0 : 1);
})();
