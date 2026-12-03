'use strict';
/* End-to-end UI check against a local Covalent instance. */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const BASE = process.env.QA_BASE || 'http://127.0.0.1:3101';
const OUT = __dirname;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const log = [];
const errors = [];
const say = (m) => { log.push(m); console.log(m); };

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  /* landing */
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, 'qa-land-full.png'), fullPage: true });
  say('landing captured, title=' + (await page.title()));

  // section shots at native scale
  for (const [name, sel] of [['agents', '#agents'], ['cap', '#capability'], ['show', '#showcase'], ['price', '#pricing']]) {
    const el = await page.$(sel);
    if (el) { await el.screenshot({ path: path.join(OUT, 'qa-' + name + '.png') }); say('shot ' + name); }
  }

  /* create a project through the real UI */
  await page.fill('#idea', '给一家旧书店做个线上小站，能查库存、预约到店取书，还要有会员借阅记录');
  await page.selectOption('#style', 'paper');
  await page.click('#goBtn');
  await page.waitForURL(/\/app/, { timeout: 15000 });
  say('redirected to ' + page.url());
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, 'qa-building.png') });
  say('building shot, rail rows=' + (await page.$$('.stagerow')).length);

  await page.waitForSelector('.tabs', { timeout: 30000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, 'qa-workspace.png') });
  say('workspace ready, tabs=' + (await page.$$('.tab')).length);

  // other tabs
  for (const t of ['brief', 'spec', 'arch', 'seo', 'tweak']) {
    await page.click('.tab[data-tab="' + t + '"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, 'qa-tab-' + t + '.png') });
  }
  say('tabs captured');

  // race
  await page.click('.tab[data-tab="preview"]');
  await page.click('[data-act="race"]');
  await page.waitForSelector('.modal', { timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, 'qa-race.png') });
  say('race modal open, cards=' + (await page.$$('.racecard')).length);

  await page.click('[data-vote="1"]');
  await page.waitForTimeout(900);
  await page.click('.tab[data-tab="preview"]').catch(() => {});
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'qa-after-vote.png') });

  // publish
  await page.click('[data-act="publish"]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, 'qa-published.png') });
  const pubText = await page.textContent('.mtop');
  say('after publish topbar=' + pubText.replace(/\s+/g, ' ').slice(0, 120));

  // mobile view
  const m = await ctx.newPage();
  await m.setViewportSize({ width: 390, height: 844 });
  await m.goto(BASE + '/', { waitUntil: 'networkidle' });
  await m.waitForTimeout(600);
  await m.screenshot({ path: path.join(OUT, 'qa-mobile.png') });
  say('mobile shot done');

  // generated site
  const pv = page.frames().find((f) => f.url().includes('/p/'));
  if (pv) {
    const h1 = await pv.textContent('h1').catch(() => null);
    say('generated h1=' + h1);
    await page.waitForTimeout(300);
    const box = await (await page.$('#pvwrap')).boundingBox();
    if (box) await page.screenshot({ path: path.join(OUT, 'qa-site.png'), clip: box });
  } else {
    say('no preview frame found');
  }

  say('errors: ' + (errors.length ? errors.join(' | ') : 'none'));
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'qa.json'), JSON.stringify({ log, errors }, null, 2), 'utf8');
})().catch((e) => {
  log.push('FATAL ' + e.message);
  fs.writeFileSync(path.join(OUT, 'qa.json'), JSON.stringify({ log, errors, fatal: e.message }, null, 2), 'utf8');
  console.log('FATAL', e.message);
  process.exit(1);
});
