'use strict';
/* 验证：模型直接生成的代码被写入真实文件，预览/快照/导出生效，迭代覆盖与安全校验有效。 */
const BASE = process.env.BASE || 'http://127.0.0.1:3300';
const http = require('http');

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = {};
    if (data) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(data); }
    const r = http.request(BASE + path, { method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        let json; try { json = JSON.parse(buf.toString('utf8')); } catch (e) { json = { raw: buf.toString('utf8') }; }
        resolve({ status: res.statusCode, data: json, text: buf.toString('utf8'), buf });
      });
    });
    r.setTimeout(15000, () => r.destroy(new Error('timeout')));
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

const HTML = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>番茄钟</title><link rel="stylesheet" href="./assets/styles.css"></head><body><h1 id="t">25:00</h1><button id="b">开始</button><script src="./assets/main.js"></script></body></html>';
const CSS = 'body{background:#0f172a;color:#fff;font-family:sans-serif;text-align:center;padding:80px}button{padding:10px 20px}';
const JS = 'var n=25*60;document.getElementById("b").addEventListener("click",function(){alert("start")});localStorage.setItem("pomo","1");';

(async () => {
  const out = { checks: {}, errors: [] };
  const convs = [];
  try {
    // 新建：模型代码直接写入
    const a = await req('POST', '/api/chat', {
      message: '做一个番茄钟应用',
      codegen: { title: '极简番茄钟', description: '25分钟倒计时并记录完成数', files: { 'index.html': HTML, 'assets/styles.css': CSS, 'assets/main.js': JS }, model: 'glm-5.3-flash' },
    });
    convs.push(a.data.conversation && a.data.conversation.id);
    out.checks.build201 = a.status === 201;
    out.checks.generatedFlag = !!(a.data.project && a.data.project.generated);
    const msg = a.data.conversation && a.data.conversation.messages[1];
    out.checks.codegenInMessage = !!(msg && msg.codegen && msg.codegen.used && /glm-5.3-flash/.test(msg.text));
    const pid = a.data.project && a.data.project.id;

    const html = await req('GET', '/api/project/' + pid + '/file?path=index.html');
    out.checks.htmlFromModel = html.status === 200 && html.data.body.includes('番茄钟') && html.data.body.includes('nova:generated-by');
    const css = await req('GET', '/api/project/' + pid + '/file?path=assets/styles.css');
    out.checks.cssFromModel = css.status === 200 && css.data.body.indexOf('#0f172a') >= 0;
    const js = await req('GET', '/api/project/' + pid + '/file?path=assets/main.js');
    out.checks.jsFromModel = js.status === 200 && js.data.body.indexOf('localStorage') >= 0;
    const brief = await req('GET', '/api/project/' + pid + '/file?path=content/brief.json');
    let bo = {}; try { bo = JSON.parse(brief.data.body); } catch (e) {}
    out.checks.briefCodegen = !!(bo.codegen && bo.codegen.used && bo.codegen.model === 'glm-5.3-flash' && bo.generated === true);

    const preview = await req('GET', '/p/' + pid + '/');
    out.checks.preview = preview.status === 200 && preview.text.includes('番茄钟');

    // 迭代：模型修改代码覆盖当前项目
    const NEWHTML = HTML.replace('25:00', '50:00');
    const b = await req('POST', '/api/chat/' + a.data.conversation.id, {
      message: '把倒计时改成50分钟',
      codegen: { title: '番茄钟50', description: '改成50分钟', files: { 'index.html': NEWHTML, 'assets/styles.css': CSS, 'assets/main.js': JS }, model: 'glm-5.3-flash' },
    });
    out.checks.tweakStatus = b.status === 200;
    const html2 = await req('GET', '/api/project/' + pid + '/file?path=index.html');
    out.checks.iterationOverwrote = html2.data.body.includes('50:00') && !html2.data.body.includes('>25:00<');
    const lastMsg = b.data.conversation.messages.slice(-1)[0];
    out.checks.tweakKind = lastMsg.kind === 'tweak';

    // 安全：非法路径 / 超大文件被过滤，至少保留 index.html
    const c = await req('POST', '/api/chat', {
      message: '安全测试',
      codegen: { files: { 'index.html': HTML, '../../evil.js': 'bad', 'assets/styles.css': CSS, 'assets/main.js': 'x'.repeat(200000) }, model: 'x' },
    });
    convs.push(c.data.conversation && c.data.conversation.id);
    const cpid = c.data.project && c.data.project.id;
    const evil = await req('GET', '/api/project/' + cpid + '/file?path=../../evil.js');
    out.checks.noPathTraversal = evil.status !== 200 || !/evil/.test(evil.text);

    // 导出仍是真实 ZIP
    const zip = await req('GET', '/api/project/' + pid + '/export');
    out.checks.export = zip.status === 200 && zip.buf.slice(0, 2).toString() === 'PK' && zip.buf.length > 1000;
  } catch (e) {
    out.errors.push(e.stack || String(e));
  } finally {
    for (const id of convs) { if (id) { try { await req('DELETE', '/api/conversation/' + id); } catch (e) {} } }
  }
  out.pass = !out.errors.length && Object.values(out.checks).every(Boolean);
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.pass ? 0 : 1);
})();
