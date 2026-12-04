'use strict';
const path = require('path');
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'D:/softs/WorkBuddydata/2026-12-03-22-07-33';
const BASE = 'http://127.0.0.1:3300';

(async () => {
  const report = { checks: {}, errors: [] };
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  let convId = '';
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    report.checks.welcome = await page.locator('.welcome h1').innerText();
    report.checks.examples = await page.locator('.example').count();
    await page.screenshot({ path: path.join(ROOT, 'nova-welcome.png'), fullPage: true });

    await page.fill('#input', '做一个个人博客首页，要有文章列表和分类');
    await page.click('#sendBtn');
    await page.waitForSelector('.rcard', { timeout: 20000 });
    await page.waitForFunction(() => !document.querySelector('#sendBtn').disabled);
    convId = new URL(page.url()).searchParams.get('c');
    report.checks.userBubble = await page.locator('.user-bubble').count();
    report.checks.card = await page.locator('.rcard').count();
    report.checks.reqRows = await page.locator('.reqlist li').count();
    report.checks.noMarketing = !/团队版|免费开始|客户评价|定价/.test(await page.locator('#threadInner').innerText());
    await page.screenshot({ path: path.join(ROOT, 'nova-chat.png'), fullPage: true });

    await page.locator('.rtabs [data-tab="files"]').click();
    report.checks.fileRows = await page.locator('[data-pane="files"] tr[data-file]').count();
    await page.locator('.rtabs [data-tab="cmd"]').click();
    report.checks.cmdBlocks = await page.locator('.termblk').count();

    await page.click('#topActions [data-act="preview"]');
    await page.waitForSelector('#drawer iframe');
    report.checks.drawer = await page.locator('#drawer.on').count();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(ROOT, 'nova-preview.png'), fullPage: false });
    await page.click('#drawerClose');

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    const mp = await mobile.newPage();
    await mp.goto(BASE + '/', { waitUntil: 'networkidle' });
    report.checks.mobileMenu = await mp.locator('#menuBtn').isVisible();
    report.checks.mobileOverflow = await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    await mp.screenshot({ path: path.join(ROOT, 'nova-mobile.png'), fullPage: false });

    if (convId) await page.request.delete(BASE + '/api/conversation/' + convId);
  } catch (e) {
    report.errors.push(e.stack || String(e));
  } finally {
    await browser.close();
  }
  report.pass = !report.errors.length && report.checks.examples === 4 && report.checks.card === 1 && report.checks.reqRows > 0 && report.checks.fileRows === 6 && report.checks.cmdBlocks === 4 && report.checks.drawer === 1 && report.checks.mobileMenu && report.checks.mobileOverflow && report.checks.noMarketing;
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
})();
