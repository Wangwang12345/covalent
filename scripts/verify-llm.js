'use strict';
/* 验证：前端传来的 LLM spec 能驱动真实文件生成，且模型输出被安全校验。 */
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

(async () => {
  const out = { checks: {}, errors: [] };
  const convs = [];
  try {
    // 1. LLM 把"深色任务面板"判成 task + 深色主题色；spec 覆盖静态判断
    const a = await req('POST', '/api/chat', {
      message: '做一个深色风格的任务面板，记录每天要做的事',
      llm: { kind: 'task', title: '深色任务面板', accent: '#0f172a', summary: '生成深色任务清单并记录每日待办', fields: ['任务', '日期', '状态'], model: 'glm-5.3-flash' },
    });
    convs.push(a.data.conversation && a.data.conversation.id);
    out.checks.build201 = a.status === 201;
    const msg = a.data.conversation && a.data.conversation.messages[1];
    out.checks.msgHasModel = !!(msg && /glm-5\.3-flash/.test(msg.text));
    out.checks.msgHasUnderstand = !!(msg && /深色任务清单/.test(msg.text));
    out.checks.llmInMessage = !!(msg && msg.llm && msg.llm.model === 'glm-5.3-flash' && msg.llm.kind === 'task');

    const pid = a.data.project && a.data.project.id;
    const css = await req('GET', '/api/project/' + pid + '/file?path=assets/styles.css');
    out.checks.accentApplied = css.status === 200 && /--ac:#0f172a/.test(css.data.body);
    const brief = await req('GET', '/api/project/' + pid + '/file?path=content/brief.json');
    let briefObj = {}; try { briefObj = JSON.parse(brief.data.body); } catch (e) {}
    out.checks.briefLlmUsed = !!(briefObj.llm && briefObj.llm.used === true && briefObj.llm.model === 'glm-5.3-flash');
    out.checks.briefSummary = !!(briefObj.llm && /深色任务清单/.test(briefObj.llm.summary || ''));

    // kind 覆盖：这句含"打卡"会被静态判成 checkin，但 LLM 说 blog，应以 LLM 为准
    const b = await req('POST', '/api/chat', {
      message: '打卡记录我的读书笔记和写作灵感',
      llm: { kind: 'blog', title: '读书笔记', accent: '#7c3aed', summary: '生成博客式的读书笔记管理', model: 'glm-5.3-flash' },
    });
    convs.push(b.data.conversation && b.data.conversation.id);
    const bhtml = await req('GET', '/api/project/' + b.data.project.id + '/file?path=content/brief.json');
    let bo = {}; try { bo = JSON.parse(bhtml.data.body); } catch (e) {}
    out.checks.kindOverridden = bo.implementation === 'blog';

    // 2. 安全校验：恶意 accent / 非法 kind 不能进入生成文件
    const c = await req('POST', '/api/chat', {
      message: '做一个测试页面',
      llm: { kind: '<script>alert(1)</script>', accent: 'red;background:url(evil)', title: '<img src=x onerror=alert(1)>', summary: 'test', model: 'x' },
    });
    convs.push(c.data.conversation && c.data.conversation.id);
    const chtml = await req('GET', '/api/project/' + c.data.project.id + '/file?path=index.html');
    const ccss = await req('GET', '/api/project/' + c.data.project.id + '/file?path=assets/styles.css');
    out.checks.noScriptInjection = !/<script>alert|<img src=x onerror/.test(chtml.data.body);
    out.checks.accentSanitized = !/evil|red;background/.test(ccss.data.body) && /--ac:#5b5bd6/.test(ccss.data.body);

    // 3. 无 llm 时仍可工作（兼容回退）
    const d = await req('POST', '/api/chat', { message: '开发一个 hello world 简洁页面，不需要其他功能' });
    convs.push(d.data.conversation && d.data.conversation.id);
    out.checks.fallbackWorks = d.status === 201 && d.data.conversation.messages[1].reality.fileCount === 6;
  } catch (e) {
    out.errors.push(e.stack || String(e));
  } finally {
    for (const id of convs) { if (id) { try { await req('DELETE', '/api/conversation/' + id); } catch (e) {} } }
  }
  out.pass = !out.errors.length && Object.values(out.checks).every(Boolean);
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.pass ? 0 : 1);
})();
