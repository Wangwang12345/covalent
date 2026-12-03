'use strict';
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';
(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true });
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage();
  await p.goto('http://127.0.0.1:3101/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const h = document.querySelector('.hero h1');
    const out = [];
    const walk = (n) => {
      if (n.nodeType === 3) {
        for (let i = 0; i < n.length; i++) {
          const rg = document.createRange();
          rg.setStart(n, i); rg.setEnd(n, i + 1);
          const b2 = rg.getBoundingClientRect();
          out.push({ ch: n.data[i], y: Math.round(b2.y), h: Math.round(b2.height), fs: getComputedStyle(n.parentElement).fontSize, cls: n.parentElement.className || n.parentElement.tagName });
        }
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n.firstChild);
    };
    walk(h.firstChild);
    walk(h.childNodes[2] && h.childNodes[2].firstChild ? h.childNodes[2].firstChild : h.childNodes[2]);
    return out;
  });
  require('fs').writeFileSync(OUT + 'chars.json', JSON.stringify(r, null, 1));
  await b.close();
})().catch((e) => require('fs').writeFileSync(OUT + 'chars.err', e.stack, 'utf8'));
