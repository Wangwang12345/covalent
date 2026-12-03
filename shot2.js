'use strict';
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:3101';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';

(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });

  const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mp = await m.newPage();
  await mp.goto(BASE + '/', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(1200);
  await mp.screenshot({ path: OUT + 'm-hero2.png', clip: { x: 0, y: 90, width: 390, height: 320 } });
  await mp.screenshot({ path: OUT + 'm-full.png', fullPage: true });

  // studio on mobile
  const sm = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const sp = await sm.newPage();
  await sp.goto(BASE + '/app', { waitUntil: 'networkidle' });
  await sp.waitForTimeout(1500);
  await sp.screenshot({ path: OUT + 'm-app.png' });
  const burger = await sp.$('#menuBtn');
  const vis = burger ? await burger.isVisible() : false;
  const open = await sp.evaluate(() => { const b2 = document.querySelector('#menuBtn'); if (b2) b2.click(); return !!b2; });
  await sp.waitForTimeout(500);
  await sp.screenshot({ path: OUT + 'm-app-menu.png' });

  // desktop studio, code + toast check
  const d = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const dp = await d.newPage();
  await dp.goto(BASE + '/app', { waitUntil: 'networkidle' });
  await dp.waitForTimeout(1200);
  await dp.screenshot({ path: OUT + 'd-app-list.png' });

  require('fs').writeFileSync(OUT + 'shot2.json', JSON.stringify({ burgerVisible: vis, clicked: open }, null, 2));
  await b.close();
})().catch((e) => { require('fs').writeFileSync(OUT + 'shot2.err', e.message, 'utf8'); process.exit(1); });
