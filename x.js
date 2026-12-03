'use strict';
const { chromium } = require('playwright-core');
const fs = require('fs');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const SHARE = 'https://covalent-studio.app.workbuddy.host/?sharecode=LVWRXK7A3R';
const O = 'https://covalent-studio.app.workbuddy.host';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';
const fails = [];
const log = [];
(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  p.on('response', (r) => { if (r.status() >= 400) fails.push(r.status() + ' ' + r.url().slice(0, 110)); });
  p.on('requestfailed', (r) => fails.push('FAIL ' + r.url().slice(0, 110) + ' ' + (r.failure() || {}).errorText));
  p.on('pageerror', (e) => fails.push('JS ' + e.message.slice(0, 160)));
  p.on('console', (m) => { if (m.type() === 'error') fails.push('CON ' + m.text().slice(0, 160)); });

  let r = await p.goto(SHARE, { waitUntil: 'load', timeout: 30000 }).catch((e) => (log.push('goto home: ' + e.message), null));
  log.push('home status=' + (r && r.status()));
  await p.waitForTimeout(1500);
  log.push('home title=' + (await p.title()));
  log.push('home body len=' + (await p.evaluate(() => document.body.innerText.length)));
  log.push('home h1=' + (await p.textContent('.hero h1').catch(() => 'NONE')));
  await p.screenshot({ path: OUT + 'X-home.png' });

  // click 派个活
  const cta = await p.$('a[href="/app"], .btn-primary');
  log.push('cta=' + !!cta);
  if (cta) {
    await p.click('a[href="/app"]').catch((e) => log.push('click fail ' + e.message));
    await p.waitForTimeout(2500);
    log.push('after click url=' + p.url());
    log.push('app body len=' + (await p.evaluate(() => document.body.innerText.length)));
    await p.screenshot({ path: OUT + 'X-app.png' });
  }

  // direct api
  const api = await p.evaluate(async () => {
    const out = {};
    for (const u of ['/api/me', '/api/stats', '/api/projects']) {
      try { const rr = await fetch(u); out[u] = rr.status; } catch (e) { out[u] = 'ERR ' + e.message; }
    }
    return out;
  }).catch((e) => ({ err: e.message }));
  log.push('api=' + JSON.stringify(api));

  log.push('fails=' + JSON.stringify(fails, null, 1));
  fs.writeFileSync(OUT + 'x.json', JSON.stringify(log, null, 2));
  await b.close();
})().catch((e) => fs.writeFileSync(OUT + 'x.err', e.stack, 'utf8'));
