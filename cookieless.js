'use strict';
/* 模拟「浏览器不保存 Cookie」的用户：每个请求都剥掉 Cookie 头，
   只剩 URL 上的 sharecode。这版如果还能正常渲染并跑构建，说明白屏问题解决了。 */
const { chromium } = require('playwright-core');
const fs = require('fs');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const O = 'https://covalent-studio.app.workbuddy.host';
const SC = 'LVWRXK7A3R';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';
const log = [];
const bad = [];

(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await c.route('**/*', (route) => {
    const h = Object.assign({}, route.request().headers());
    delete h.cookie;
    route.continue({ headers: h });
  });
  const p = await c.newPage();
  p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().replace(O, '').slice(0, 90)); });

  await p.goto(O + '/app?sharecode=' + SC, { waitUntil: 'networkidle', timeout: 40000 });
  await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({
    bg: getComputedStyle(document.body).backgroundColor,
    items: document.querySelectorAll('.pitem').length,
    composer: !!document.querySelector('#idea2'),
    fonts: getComputedStyle(document.body).fontFamily.slice(0, 30)
  }));
  log.push('cookieless /app -> ' + JSON.stringify(st));
  await p.screenshot({ path: OUT + 'NC-app.png' });

  // 真的建一个站
  await p.fill('#idea2', '做一个独立播客的官网，能听最新一期、看嘉宾列表、订阅邮件');
  await p.click('#build2 button[type=submit]');
  await p.waitForTimeout(2500);
  log.push('after submit url=' + p.url().replace(O, ''));
  log.push('steps=' + (await p.$$('.tstep')).length);
  await p.screenshot({ path: OUT + 'NC-build.png' });
  await p.waitForTimeout(9000);
  log.push('steps later=' + (await p.$$('.tstep')).length);
  const term = await p.textContent('#termbody').catch(() => '');
  log.push('term=' + term.replace(/\s+/g, ' ').slice(0, 120));
  await p.screenshot({ path: OUT + 'NC-done.png' });

  // 首页
  const p2 = await c.newPage();
  await p2.goto(O + '/?sharecode=' + SC, { waitUntil: 'networkidle', timeout: 40000 });
  await p2.waitForTimeout(1200);
  const h = await p2.evaluate(() => ({
    bg: getComputedStyle(document.body).backgroundColor,
    h1: (document.querySelector('.hero h1') || {}).innerText.replace(/\n/g, ' '),
    cards: document.querySelectorAll('.scard').length
  }));
  log.push('cookieless home -> ' + JSON.stringify(h));
  await p2.screenshot({ path: OUT + 'NC-home.png' });

  log.push('bad=' + JSON.stringify(bad.slice(0, 10)));
  fs.writeFileSync(OUT + 'nc.json', JSON.stringify(log, null, 2));
  await b.close();
})().catch((e) => fs.writeFileSync(OUT + 'nc.err', e.stack, 'utf8'));
