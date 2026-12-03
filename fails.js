'use strict';
const { chromium } = require('playwright-core');
const fs = require('fs');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const SHARE = 'https://covalent-studio.app.workbuddy.host/?sharecode=LVWRXK7A3R';
const ORIGIN = 'https://covalent-studio.app.workbuddy.host';
const fails = [];
(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  p.on('requestfailed', (r) => fails.push('FAILED ' + r.url() + ' ' + (r.failure() || {}).errorText));
  p.on('response', (r) => { if (r.status() >= 400) fails.push(r.status() + ' ' + r.url()); });
  for (const u of [SHARE, ORIGIN + '/app', ORIGIN + '/s/frame/']) {
    await p.goto(u, { waitUntil: 'networkidle' }).catch((e) => fails.push('nav ' + u + ' ' + e.message));
    await p.waitForTimeout(900);
  }
  fs.writeFileSync('D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\fails.json', JSON.stringify(fails, null, 2));
  await b.close();
})().catch((e) => fs.writeFileSync('D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\fails.err', e.stack, 'utf8'));
