'use strict';
/* 线上端到端：真实访问分享链接，输入需求，验证真调大模型并生成真实文件。 */
const path = require('path');
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'D:/softs/WorkBuddydata/2026-12-03-22-07-33';
const TARGET = 'https://nova-covalent-chat.app.workbuddy.host/?sharecode=4U6747RZCZ';

(async () => {
  const report = { checks: {}, errors: [], cloudCalls: [] };
  const browser = await chromium.launch({
    executablePath: EDGE, headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server', '--ignore-certificate-errors'],
  });
  let convId = '';
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
    page.on('response', (r) => { if (r.url().indexOf('/.cloud/llm/') >= 0) report.cloudCalls.push(r.status()); });

    await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 45000 });
    report.checks.pageLoaded = (await page.title()).indexOf('Covalent') >= 0;
    report.checks.sdkLoaded = await page.evaluate(() => typeof window.WorkBuddyCloud === 'object');

    await page.click('#newChat');
    await page.fill('#input', '帮我做一个咖啡店预约座位的应用，要能填姓名、日期和人数');
    await page.click('#sendBtn');
    await page.waitForFunction(() => {
      var b = document.querySelector('#sendBtn');
      var t = document.querySelector('#threadInner');
      return b && !b.disabled && t && /模型理解|本地规则引擎/.test(t.innerText);
    }, { timeout: 90000 });

    convId = new URL(page.url()).searchParams.get('c');
    const thread = await page.locator('#threadInner').innerText();
    report.checks.card = await page.locator('.rcard').count();
    report.checks.llmTab = await page.locator('[data-tab="llm"]').count();
    report.checks.noStaticEngine = !/本地规则引擎/.test(thread);
    if (report.checks.llmTab) {
      await page.locator('[data-tab="llm"]').click();
      const pane = await page.locator('[data-pane="llm"]').innerText();
      report.checks.llmPane = pane;
      report.checks.kindFromModel = /booking/.test(pane);
    }
    await page.screenshot({ path: path.join(ROOT, 'nova-online-llm.png'), fullPage: false });
  } catch (e) {
    report.errors.push(e.stack || String(e));
  } finally {
    if (convId) { try { await page.request.delete('https://nova-covalent-chat.app.workbuddy.host/api/conversation/' + convId + '?sharecode=4U6747RZCZ'); } catch (e) {} }
    await browser.close();
  }
  report.pass = !report.errors.length && report.checks.pageLoaded && report.checks.sdkLoaded &&
    report.checks.card === 1 && report.checks.llmTab === 1 && report.checks.noStaticEngine &&
    report.checks.kindFromModel && report.cloudCalls.filter((s) => s === 200).length >= 2;
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
})();
