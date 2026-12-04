'use strict';
/* 端到端：真实浏览器里从输入框触发 SDK 调大模型，验证整条链路。 */
const path = require('path');
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'D:/softs/WorkBuddydata/2026-12-03-22-07-33';
const BASE = 'http://127.0.0.1:3300';

(async () => {
  const report = { checks: {}, errors: [], cloudCalls: [] };
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  let convId = '';
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
    page.on('response', (r) => { if (r.url().indexOf('/.cloud/llm/') >= 0) report.cloudCalls.push(r.status() + ' ' + r.url().split('?')[0].split('.host')[1]); });

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    report.checks.sdkLoaded = await page.evaluate(() => typeof window.WorkBuddyCloud === 'object');
    report.checks.cloudConfig = await page.evaluate(() => !!(window.NOVA_CLOUD && window.NOVA_CLOUD.publishableKey));

    // 用户原话：语义上会被静态规则判成 task，但模型应正确识别为 checkin（健身打卡）
    await page.fill('#input', '帮我做一个健身打卡应用，记录每次跑步的力量训练时长');
    await page.click('#sendBtn');
    await page.waitForFunction(() => {
      var b = document.querySelector('#sendBtn');
      var t = document.querySelector('#threadInner');
      return b && !b.disabled && t && /模型理解|本地规则引擎/.test(t.innerText);
    }, { timeout: 60000 });

    convId = new URL(page.url()).searchParams.get('c');
    const thread = await page.locator('#threadInner').innerText();
    report.checks.card = await page.locator('.rcard').count();
    report.checks.llmTab = await page.locator('[data-tab="llm"]').count();
    report.checks.modelBadge = /glm|deepseek|auto|GPT|Claude/i.test(thread);
    report.checks.noStaticEngine = !/本地规则引擎/.test(thread);

    // 点开"模型理解"标签，确认识别类型来自模型
    if (report.checks.llmTab) {
      await page.locator('[data-tab="llm"]').click();
      const pane = await page.locator('[data-pane="llm"]').innerText();
      report.checks.llmPane = pane;
      report.checks.kindFromModel = /checkin/.test(pane);
    }

    // 预览真实生成的站点
    await page.click('#topActions [data-act="preview"]');
    await page.waitForSelector('#drawer iframe');
    await page.waitForTimeout(600);
    const frame = page.frameLocator('#drawer iframe');
    report.checks.previewRenders = await frame.locator('body').count() === 1;
    await page.screenshot({ path: path.join(ROOT, 'nova-llm-e2e.png'), fullPage: false });
  } catch (e) {
    report.errors.push(e.stack || String(e));
  } finally {
    if (convId) { try { await page.request.delete(BASE + '/api/conversation/' + convId); } catch (e) {} }
    await browser.close();
  }
  report.pass = !report.errors.length && report.checks.sdkLoaded && report.checks.cloudConfig &&
    report.checks.card === 1 && report.checks.llmTab === 1 && report.checks.modelBadge &&
    report.checks.noStaticEngine && report.checks.kindFromModel && report.checks.previewRenders &&
    report.cloudCalls.length >= 2;
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
})();
