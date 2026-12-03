'use strict';
const { chromium } = require('playwright-core');
const fs = require('fs');
const URL = 'https://covalent-studio.app.workbuddy.host/?sharecode=LVWRXK7A3R';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const out = [];
const errs = [];
(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true });
  const p = await b.newPage({ viewport: { width: 1440, height: 1100 } });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message));
  p.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url()); });

  await p.goto(URL, { waitUntil: 'networkidle', timeout: 45000 });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\live-1.png' });
  out.push('title=' + (await p.title()));
  out.push('showcase cards=' + (await p.$$('.scard')).length);
  out.push('trust=' + (await p.textContent('#trustline')).replace(/\s+/g, ' '));

  // open the app console
  await p.click('a[href="/app"]');
  await p.waitForTimeout(1800);
  await p.screenshot({ path: 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\live-2.png' });
  out.push('app url=' + p.url());
  out.push('side items=' + (await p.$$('.pitem')).length);

  // open first project
  const first = await p.$('.pitem');
  if (first) { await first.click(); await p.waitForTimeout(2500); }
  await p.screenshot({ path: 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\live-3.png' });
  out.push('workspace tabs=' + (await p.$$('.tab')).length);

  out.push('errors=' + (errs.length ? errs.join(' | ') : 'none'));
  await b.close();
  fs.writeFileSync('D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\live.json', JSON.stringify({ out, errs }, null, 2));
})();
