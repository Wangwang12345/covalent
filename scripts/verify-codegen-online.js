'use strict';
/* 线上端到端：真实分享链接 → 模型直接写代码 → 预览可运行。 */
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
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) report.errors.push('console: ' + m.text()); });
    page.on('response', (r) => { if (r.url().indexOf('/.cloud/llm/') >= 0) report.cloudCalls.push(r.status()); });

    await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 45000 });
    report.checks.sdk = await page.evaluate(() => typeof window.WorkBuddyCloud === 'object');
    await page.waitForTimeout(1500);
    await page.click('#newChat');
    await page.waitForSelector('.welcome', { timeout: 10000 });
    await page.fill('#input', '做一个倒计时应用：自定义分钟数，开始和重置，深色大数字，记录今天完成次数');
    await page.click('#sendBtn');
    // 生成过程中应出现真实处理面板（阶段 + 文件产出 + 字符/token）。
    try {
      await page.waitForSelector('#procMsg .proc-card', { timeout: 8000 });
      report.checks.procPanelLive = true;
      report.checks.procLiveText = (await page.locator('#procMsg .proc-card').innerText()).slice(0, 200);
      report.checks.procFiles = await page.locator('#procMsg .proc-file').count();
    } catch (e) {
      report.checks.procPanelLive = false;
    }
    await page.waitForFunction(() => {
      var b = document.querySelector('#sendBtn');
      var t = document.querySelector('#threadInner');
      return b && !b.disabled && t && /模型生成/.test(t.innerText);
    }, null, { timeout: 150000 });

    convId = new URL(page.url()).searchParams.get('c');
    report.checks.card = await page.locator('.rcard').count();
    report.checks.noStatic = !/本地规则引擎/.test(await page.locator('#threadInner').innerText());
    await page.locator('[data-tab="llm"]').first().click();
    report.checks.pane = (await page.locator('[data-pane="llm"]').first().innerText()).slice(0, 300);
    report.checks.directCode = /直接写代码/.test(report.checks.pane);
    report.checks.processPersisted = /处理过程/.test(report.checks.pane) && /tokens|字符|流式生成/.test(report.checks.pane);

    await page.click('#topActions [data-act="preview"]');
    await page.waitForSelector('#drawer iframe');
    const frame = page.frameLocator('#drawer iframe');
    await frame.locator('body').waitFor({ timeout: 10000 });
    report.checks.previewText = (await frame.locator('body').innerText()).slice(0, 120);
    report.checks.previewRuns = report.checks.previewText.replace(/\s/g, '').length > 3;
    await page.screenshot({ path: path.join(ROOT, 'nova-codegen-online.png'), fullPage: false });
  } catch (e) {
    report.errors.push(e.stack || String(e));
  } finally {
    if (convId) { try { await page.request.delete('https://nova-covalent-chat.app.workbuddy.host/api/conversation/' + convId + '?sharecode=4U6747RZCZ'); } catch (e) {} }
    await browser.close();
  }
  report.pass = !report.errors.length && report.checks.sdk && report.checks.card === 1 &&
    report.checks.noStatic && report.checks.directCode && report.checks.previewRuns &&
    report.checks.procPanelLive && report.checks.procFiles === 3 && report.checks.processPersisted &&
    report.cloudCalls.filter((s) => s === 200).length >= 2;
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
})();
