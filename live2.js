'use strict';
/* 线上验收：首页 / 工作台 / 真实终端 / 已发布站点 */
const { chromium } = require('playwright-core');
const fs = require('fs');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const SHARE = 'https://covalent-studio.app.workbuddy.host/?sharecode=LVWRXK7A3R';
const ORIGIN = 'https://covalent-studio.app.workbuddy.host';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';
const log = [];
const errs = [];

(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url()); });

  await p.goto(SHARE, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  log.push('home title=' + (await p.title()));
  log.push('home h1=' + (await p.textContent('.hero h1')).replace(/\s+/g, ' ').trim());
  await p.screenshot({ path: OUT + 'L-home.png' });
  await p.screenshot({ path: OUT + 'L-home-full.png', fullPage: true });

  const projects = await p.evaluate(async () => {
    const r = await fetch('/api/projects');
    const j = await r.json();
    return (j.projects || []).map((x) => ({ id: x.id, brand: x.brand, slug: x.slug, done: x.done }));
  });
  log.push('projects=' + projects.length + ' ' + projects.map((x) => x.brand).join(','));

  await p.goto(ORIGIN + '/app', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  log.push('app items=' + (await p.$$('.pitem')).length + ' composer=' + !!(await p.$('#idea2')));

  if (projects[0]) {
    await p.goto(ORIGIN + '/app#/p/' + projects[0].id, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1500);
    const steps = (await p.$$('.tstep')).length;
    const term = await p.textContent('#termbody').catch(() => '');
    log.push('studio steps=' + steps + ' termHasCmd=' + /\$ /.test(term) + ' termHasWorkspace=' + /\/workspace/.test(term));
    await p.screenshot({ path: OUT + 'L-studio.png' });
    await p.click('#seg button[data-panel="code"]');
    await p.waitForTimeout(800);
    log.push('code files=' + (await p.$$('.fnode[data-f]')).length);
    await p.screenshot({ path: OUT + 'L-code.png' });
  }

  if (projects[1]) {
    await p.goto(ORIGIN + '/s/' + projects[1].slug + '/', { waitUntil: 'networkidle' });
    await p.waitForTimeout(800);
    log.push('published site h1=' + (await p.textContent('h1').catch(() => '-')).replace(/\s+/g, ' ').slice(0, 60));
    await p.screenshot({ path: OUT + 'L-site.png' });
  }

  const m = await b.newContext({ viewport: { width: 390, height: 844 } });
  const mp = await m.newPage();
  await mp.goto(SHARE, { waitUntil: 'networkidle' });
  await mp.waitForTimeout(800);
  await mp.goto(ORIGIN + '/app', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(900);
  log.push('mobile burger=' + (await mp.isVisible('#menuBtn')));
  await mp.screenshot({ path: OUT + 'L-mobile-app.png' });

  log.push('errors=' + (errs.length ? errs.join(' | ') : 'none'));
  fs.writeFileSync(OUT + 'live2.json', JSON.stringify({ log, errs }, null, 2));
  await b.close();
})().catch((e) => fs.writeFileSync(OUT + 'live2.err', e.stack, 'utf8'));
