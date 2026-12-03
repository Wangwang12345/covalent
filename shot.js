'use strict';
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:3101';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';

(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });

  // desktop home
  const d = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const p = await d.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1800);
  await p.screenshot({ path: OUT + 'h-hero.png' });
  await p.screenshot({ path: OUT + 'h-full.png', fullPage: true });

  // mobile hero, 2x
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mp = await m.newPage();
  await mp.goto(BASE + '/', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(1200);
  await mp.screenshot({ path: OUT + 'm-hero.png', clip: { x: 0, y: 100, width: 390, height: 300 } });

  // metrics of h1 lines
  const info = await mp.evaluate(() => {
    const h = document.querySelector('.hero h1');
    const cs = getComputedStyle(h);
    const r = h.getBoundingClientRect();
    return {
      font: cs.fontSize, lh: cs.lineHeight, ls: cs.letterSpacing,
      h: Math.round(r.height), w: Math.round(r.width),
      html: h.innerHTML.slice(0, 200),
      gradW: (() => { const g = h.querySelector('.grad'); if (!g) return null; const gr = g.getBoundingClientRect(); return { w: Math.round(gr.width), h: Math.round(gr.height), fs: getComputedStyle(g).fontSize }; })()
    };
  });
  require('fs').writeFileSync(OUT + 'h1info.json', JSON.stringify(info, null, 2));

  await b.close();
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
