'use strict';
/* 完全以用户视角跑一遍线上主流程：开首页 → 派个活 → 点开始 → 等构建 → 看预览/发布 */
const { chromium } = require('playwright-core');
const fs = require('fs');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const SHARE = 'https://covalent-studio.app.workbuddy.host/?sharecode=LVWRXK7A3R';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';
const log = [];
const fails = [];

(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  p.on('response', (r) => { const u = r.url(); if (u.includes('workbuddy.host') && r.status() >= 400) fails.push(r.status() + ' ' + u.slice(0, 120)); });
  p.on('pageerror', (e) => fails.push('JS ' + e.message.slice(0, 160)));
  p.on('console', (m) => { if (m.type() === 'error') fails.push('CON ' + m.text().slice(0, 160)); });

  await p.goto(SHARE, { waitUntil: 'networkidle', timeout: 40000 });
  const t0 = Date.now();
  log.push('home loaded in ' + (Date.now() - t0) + 'ms');

  // 首页输入框直接派活
  const ta = await p.$('#idea');
  log.push('home composer=' + !!ta);
  if (ta) {
    await ta.fill('给一家只做手冲的社区咖啡馆做官网，能看今日豆单、在线预约座位');
    await p.click('#build button[type=submit]');
    await p.waitForTimeout(1200);
    log.push('after submit url=' + p.url());
  }

  // 进工作台
  if (!p.url().includes('/app')) {
    await p.goto(SHARE.replace('/?', '/app?'), { waitUntil: 'networkidle', timeout: 40000 }).catch((e) => log.push('app nav fail ' + e.message));
  }
  await p.waitForTimeout(1500);
  log.push('app url=' + p.url() + ' items=' + (await p.$$('.pitem')).length);

  const steps = (await p.$$('.tstep')).length;
  log.push('steps now=' + steps);
  await p.screenshot({ path: OUT + 'Y-live-build.png' });
  await p.waitForTimeout(6000);
  const steps2 = (await p.$$('.tstep')).length;
  log.push('steps +6s=' + steps2);
  const term = await p.textContent('#termbody').catch(() => '');
  log.push('term sample=' + term.replace(/\s+/g, ' ').slice(0, 160));
  await p.screenshot({ path: OUT + 'Y-live-build2.png' });

  log.push('fails=' + JSON.stringify(fails.slice(0, 8)));
  fs.writeFileSync(OUT + 'y.json', JSON.stringify(log, null, 2));
  await b.close();
})().catch((e) => fs.writeFileSync(OUT + 'y.err', e.stack, 'utf8'));
