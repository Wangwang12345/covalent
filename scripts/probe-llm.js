'use strict';
/* 探针：在真实浏览器里从线上域名加载官方 SDK，验证 LLM 调用能否穿过 sharecode 网关。 */
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = 'https://nova-covalent-chat.app.workbuddy.host/?sharecode=4U6747RZCZ';
const ENDPOINT = 'https://nova-covalent-chat.app.workbuddy.host';
const PK = 'wbpk_5MGwG5L2IUDThU8eMEe41n_gOvIzzb6ruX9piePsjurQuDZVKxCJ7v1';
const SDK = 'https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js';

(async () => {
  const report = { steps: [], errors: [] };
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu', '--ignore-certificate-errors'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
    page.on('response', (r) => { if (r.url().indexOf('/.cloud/') >= 0) report.steps.push('cloud HTTP ' + r.status() + ' ' + r.url().split('?')[0]); });

    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    report.steps.push('page loaded, title=' + (await page.title()));

    await page.addScriptTag({ url: SDK });
    report.steps.push('sdk script injected, global=' + await page.evaluate(() => typeof window.WorkBuddyCloud));

    const models = await page.evaluate(async ({ ENDPOINT, PK }) => {
      const cloud = window.WorkBuddyCloud.createWorkBuddyCloud({ endpoint: ENDPOINT, publishableKey: PK });
      window.__cloud = cloud;
      try {
        const list = await cloud.llm.models.list();
        return { ok: true, count: list.length, first: list.slice(0, 3).map((m) => ({ id: m.id, name: m.name, disabled: m.disabled })) };
      } catch (e) {
        return { ok: false, code: e && e.error && e.error.code, message: e && e.message };
      }
    }, { ENDPOINT, PK });
    report.models = models;

    if (models.ok && models.count) {
      const chat = await page.evaluate(async () => {
        const cloud = window.__cloud;
        let answer = '';
        try {
          for await (const chunk of cloud.llm.chat.completions.create({
            model: 'default',
            messages: [
              { role: 'system', content: 'You are a helpful assistant. Reply with JSON only.' },
              { role: 'user', content: 'Return JSON: {"ok":true,"value":"pong"}' },
            ],
            stream: true,
            response_format: { type: 'json_object' },
          })) {
            const d = chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
            if (d && d.content) answer += d.content;
          }
          return { ok: true, answer: answer.slice(0, 200) };
        } catch (e) {
          return { ok: false, code: e && e.error && e.error.code, message: e && e.message, partial: answer.slice(0, 200) };
        }
      });
      report.chat = chat;
    }
  } catch (e) {
    report.errors.push(e.stack || String(e));
  } finally {
    await browser.close();
  }
  const out = JSON.stringify(report, null, 2);
  require('fs').writeFileSync('D:/softs/WorkBuddydata/2026-12-03-22-07-33/nova-chat/scripts/probe-llm-result.json', out, 'utf8');
  console.log(out);
})();
