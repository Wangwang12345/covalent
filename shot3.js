'use strict';
const { chromium } = require('playwright-core');
const fs = require('fs');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:3101';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';
const log = [];

(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });

  // desktop home
  const d = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const p = await d.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1600);
  await p.screenshot({ path: OUT + 'v-hero.png' });

  // desktop studio on a finished project
  const dp = await d.newPage();
  await dp.goto(BASE + '/app', { waitUntil: 'networkidle' });
  await dp.waitForTimeout(800);
  const firstId = await dp.evaluate(async () => {
    const r = await fetch('/api/projects'); const j = await r.json();
    return (j.projects || [])[0] && j.projects[0].id;
  });
  await dp.goto(BASE + '/app#/p/' + firstId, { waitUntil: 'networkidle' });
  await dp.waitForTimeout(1500);
  await dp.screenshot({ path: OUT + 'v-studio.png' });

  // mobile studio drawer
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mp = await m.newPage();
  await mp.goto(BASE + '/app', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(900);
  const burgerVis = await mp.isVisible('#menuBtn');
  log.push('burger visible=' + burgerVis);
  await mp.screenshot({ path: OUT + 'v-m-app0.png' });
  if (burgerVis) {
    await mp.click('#menuBtn');
    await mp.waitForTimeout(500);
    await mp.screenshot({ path: OUT + 'v-m-menu.png' });
    const items = await mp.$$('.pitem');
    log.push('drawer items=' + items.length);
    if (items.length) {
      await items[0].click();
      await mp.waitForTimeout(1200);
      const open = await mp.evaluate(() => document.querySelector('#side').classList.contains('open'));
      log.push('drawer still open after pick=' + open);
      await mp.screenshot({ path: OUT + 'v-m-proj.png' });
    }
  }
  fs.writeFileSync(OUT + 'shot3.json', JSON.stringify(log, null, 2));
  await b.close();
})().catch((e) => fs.writeFileSync(OUT + 'shot3.err', e.stack, 'utf8'));
