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
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });

    const idea = '帮我设计一个健身每日打卡网页，不需要登录';
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.fill('#input', idea);
    await page.click('#sendBtn');
    await page.waitForSelector('.rcard', { timeout: 20000 });
    convId = new URL(page.url()).searchParams.get('c');
    report.checks.card = await page.locator('.rcard').count() === 1;
    const pid = await page.evaluate(() => {
      const r = window;
      return null;
    });

    const projectId = await page.locator('.racts a[href*="/export"]').getAttribute('href').then((h) => h.match(/\/api\/project\/([^/]+)\/export/)[1]);
    await page.goto(BASE + '/p/' + projectId + '/', { waitUntil: 'networkidle' });
    report.checks.form = await page.locator('#checkinForm, #f').count() >= 1;
    const jsRes = await page.request.get(BASE + '/p/' + projectId + '/assets/main.js');
    report.checks.localStorageCode = (await jsRes.text()).includes('localStorage') && (await jsRes.text()).includes('addEventListener');
    report.checks.noLogin = await page.locator('input[type="password"]').count() === 0;

    await page.fill('#date', '2026-12-04');
    await page.selectOption('#type', '跑步');
    await page.fill('#min', '30');
    await page.fill('#note', '完成 5 公里');
    await page.click('#f button[type="submit"]');
    await page.waitForTimeout(300);
    report.checks.recordVisible = (await page.locator('#list').innerText()).includes('完成 5 公里');
    report.checks.total = await page.locator('#total').innerText();
    report.checks.stored = await page.evaluate(() => JSON.parse(localStorage.getItem('nova-checkin-v1') || '[]').length);
    await page.screenshot({ path: path.join(ROOT, 'nova-checkin-working.png'), fullPage: true });

    await page.reload({ waitUntil: 'networkidle' });
    report.checks.persistedAfterReload = (await page.locator('#list').innerText()).includes('完成 5 公里');

    if (convId) await page.request.delete(BASE + '/api/conversation/' + convId);
  } catch (e) {
    report.errors.push(e.stack || String(e));
  } finally {
    await browser.close();
  }
  report.pass = !report.errors.length && report.checks.card && report.checks.form && report.checks.localStorageCode && report.checks.noLogin && report.checks.recordVisible && report.checks.stored === 1 && report.checks.persistedAfterReload;
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
})();
