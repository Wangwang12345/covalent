'use strict';
const { chromium } = require('playwright-core');
const fs = require('fs');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const SHARE = 'https://covalent-studio.app.workbuddy.host/?sharecode=LVWRXK7A3R';
const ORIGIN = 'https://covalent-studio.app.workbuddy.host';
(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const p = await c.newPage();
  await p.goto(SHARE, { waitUntil: 'networkidle' });
  const id = await p.evaluate(async () => {
    const r = await fetch('/api/projects'); const j = await r.json();
    return j.projects[0].id;
  });
  await p.goto(ORIGIN + '/app#/p/' + id, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\top.png', clip: { x: 700, y: 0, width: 740, height: 52 } });
  const box = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('.st-top .btn, .st-top .seg').forEach((e) => {
      const r = e.getBoundingClientRect();
      out.push({ t: e.textContent.trim().slice(0, 10), x: Math.round(r.x), w: Math.round(r.width), ow: e.scrollWidth });
    });
    return out;
  });
  fs.writeFileSync('D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\top.json', JSON.stringify(box, null, 1));
  await b.close();
})().catch((e) => fs.writeFileSync('D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\top.err', e.stack, 'utf8'));
