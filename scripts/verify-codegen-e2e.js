'use strict';
/* 端到端：真实调模型生成代码 → 写入 → 预览可交互 → 迭代修改 → 再次预览。 */
const path = require('path');
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'D:/softs/WorkBuddydata/2026-12-03-22-07-33';
const BASE = process.env.BASE || 'http://127.0.0.1:3300';

(async () => {
  const report = { checks: {}, errors: [], cloudCalls: [] };
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  let convId = '';
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
    page.on('response', (r) => { if (r.url().indexOf('/.cloud/llm/') >= 0) report.cloudCalls.push(r.status()); });

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.click('#newChat');

    // 第一次：让模型生成一个具体、非模板化的产品：番茄钟
    await page.fill('#input', '做一个极简番茄钟：25分钟倒计时，开始/暂停/重置，记录今天完成几个，深色背景大字显示');
    await page.click('#sendBtn');
    await page.waitForFunction(() => {
      var b = document.querySelector('#sendBtn');
      var t = document.querySelector('#threadInner');
      return b && !b.disabled && t && /模型生成/.test(t.innerText);
    }, null, { timeout: 120000 });

    convId = new URL(page.url()).searchParams.get('c');
    const thread = await page.locator('#threadInner').innerText();
    report.checks.card = await page.locator('.rcard').count();
    report.checks.modelTab = await page.locator('[data-tab="llm"]').count();
    report.checks.noStaticEngine = !/本地规则引擎/.test(thread);
    await page.locator('[data-tab="llm"]').click();
    report.checks.modelPane = (await page.locator('[data-pane="llm"]').innerText()).slice(0, 300);
    report.checks.directCode = /直接写代码/.test(report.checks.modelPane);
    // 处理过程摘要应固化进消息，可在「模型生成」页签回看。
    report.checks.processPersisted = /处理过程/.test(report.checks.modelPane) && /tokens|字符|流式生成/.test(report.checks.modelPane);

    // 预览：模型生成的代码要在沙箱 iframe 里真跑起来
    await page.click('#topActions [data-act="preview"]');
    await page.waitForSelector('#drawer iframe');
    const frame = page.frameLocator('#drawer iframe');
    await frame.locator('body').waitFor({ timeout: 10000 });
    const bodyText = await frame.locator('body').innerText();
    report.checks.previewBody = bodyText.slice(0, 120);
    report.checks.previewHasContent = bodyText.replace(/\s/g, '').length > 3;
    report.checks.sandbox = await page.locator('#drawer iframe').getAttribute('sandbox');
    await page.click('#drawerClose');

    // 迭代：让模型把主题改成"金色"
    await page.fill('#input', '把背景改成金色主题，其他功能保留');
    await page.click('#sendBtn');
    await page.waitForFunction(() => {
      var b = document.querySelector('#sendBtn');
      return b && !b.disabled && document.querySelectorAll('.rcard').length >= 2;
    }, null, { timeout: 120000 });
    report.checks.cardCount = await page.locator('.rcard').count();
    report.checks.twiceGenerated = (await page.locator('#threadInner').innerText()).split('直接写代码').length - 1 >= 1;

    await page.screenshot({ path: path.join(ROOT, 'nova-codegen-e2e.png'), fullPage: false });
  } catch (e) {
    report.errors.push(e.stack || String(e));
  } finally {
    if (convId) { try { await page.request.delete(BASE + '/api/conversation/' + convId); } catch (e) {} }
    await browser.close();
  }
  report.pass = !report.errors.length && report.checks.card === 1 && report.checks.modelTab === 1 &&
    report.checks.noStaticEngine && report.checks.directCode && report.checks.previewHasContent &&
    /allow-scripts/.test(report.checks.sandbox || '') && report.checks.cardCount === 2 &&
    report.cloudCalls.filter((s) => s === 200).length >= 4;
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
})();
