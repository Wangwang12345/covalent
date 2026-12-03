'use strict';
/* UI check for the new studio: agent writes files, terminal is real. */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const BASE = process.env.QA_BASE || 'http://127.0.0.1:3101';
const OUT = path.dirname(__filename);
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const log = [];
const errs = [];
const say = (m) => { log.push(m); console.log(m); };

(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--hide-scrollbars'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url()); });

  await page.goto(BASE + '/app', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'n-new.png') });
  say('empty state ok, composer=' + !!(await page.$('#idea2')));

  await page.fill('#idea2', '给一家旧书店做个线上小站，能查库存、预约到店取书，还要有会员借阅记录');
  await page.selectOption('#style2', 'paper');
  await page.click('#build2 button[type=submit]');
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(OUT, 'n-building.png') });
  say('building: steps=' + (await page.$$('.tstep')).length + ' termlines=' + (await page.$$('.tline')).length);

  await page.waitForTimeout(3200);
  await page.screenshot({ path: path.join(OUT, 'n-building2.png') });
  say('mid: steps=' + (await page.$$('.tstep')).length + ' writes=' + (await page.$$('.tool .ic.wr')).length);

  // wait for completion
  await page.waitForFunction(() => document.querySelectorAll('.tstep').length > 12 && !document.querySelector('#runningRow'), { timeout: 40000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'n-done.png') });
  say('done: steps=' + (await page.$$('.tstep')).length + ' termlines=' + (await page.$$('.tline')).length);

  const termText = await page.textContent('#termbody');
  say('term has mkdir=' + /mkdir -p assets content/.test(termText) + ' has pwd=' + /pwd/.test(termText));

  // preview
  await page.click('#seg button[data-panel="preview"]');
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(OUT, 'n-preview.png') });
  const pv = page.frames().find((f) => f.url().includes('/p/'));
  say('preview frame=' + !!pv + (pv ? ' h1=' + (await pv.textContent('h1').catch(() => '-')) : ''));

  // code
  await page.click('#seg button[data-panel="code"]');
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, 'n-code.png') });
  const fileNodes = await page.$$eval('.fnode[data-f]', (els) => els.map((e) => e.getAttribute('data-f')));
  say('files=' + fileNodes.join(','));
  await page.click('.fnode[data-f="assets/styles.css"]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'n-css.png') });
  say('css lines=' + (await page.$$eval('.codebox pre .ln', (e) => e.length)));

  // tweak via chat
  await page.click('#seg button[data-panel="term"]');
  await page.fill('#chatInput', '换成青色，标题再短一点');
  await page.press('#chatInput', 'Enter');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, 'n-tweak.png') });
  const bubbles = await page.$$eval('.bubble', (els) => els.map((e) => e.textContent.slice(0, 60)));
  say('bubbles=' + JSON.stringify(bubbles));
  const term2 = await page.textContent('#termbody');
  say('term after tweak has grep=' + /--ac:/.test(term2));

  // verify the file really changed on disk via API
  const id = await page.evaluate(() => location.hash.replace('#/p/', ''));
  const css = await page.evaluate(async (id) => {
    const r = await fetch('/api/project/' + id + '/file?path=assets/styles.css');
    const j = await r.json();
    return (j.body || '').split('\n').filter((l) => l.includes('--ac:')).join(' | ');
  }, id);
  say('disk css accent: ' + css.slice(0, 120));

  // publish
  await page.click('[data-a="publish"]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, 'n-published.png') });
  say('published=' + !!(await page.$('[data-a="copy"]')));

  // session 2 (http log)
  await page.click('.tabx[data-s="2"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'n-session2.png') });
  say('session2 lines=' + (await page.$$('.tline')).length);

  // mobile
  const m = await ctx.newPage();
  await m.setViewportSize({ width: 390, height: 844 });
  await m.goto(BASE + '/', { waitUntil: 'networkidle' });
  await m.waitForTimeout(500);
  await m.screenshot({ path: path.join(OUT, 'n-mobile.png') });

  say('errors=' + (errs.length ? errs.join(' | ') : 'none'));
  await b.close();
  fs.writeFileSync(path.join(OUT, 'qa2.json'), JSON.stringify({ log, errs }, null, 2));
})().catch((e) => {
  log.push('FATAL ' + e.message);
  fs.writeFileSync(path.join(OUT, 'qa2.json'), JSON.stringify({ log, errs, fatal: e.message }, null, 2));
  console.log('FATAL', e.message);
  process.exit(1);
});
