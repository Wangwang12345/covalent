'use strict';
const { chromium } = require('playwright-core');
const fs = require('fs');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:3101';
const OUT = 'D:\\softs\\WorkBuddydata\\2026-12-03-22-07-33\\';
const log = [];
(async () => {
  const b = await chromium.launch({ executablePath: EDGE, headless: true });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  const bad = [];
  p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().replace(BASE, '')); });

  await p.goto(BASE + '/app?sharecode=ABC123', { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  const dom = await p.evaluate(() => ({
    css: Array.from(document.querySelectorAll('link[rel=stylesheet]')).map((e) => e.getAttribute('href')),
    js: Array.from(document.querySelectorAll('script[src]')).map((e) => e.getAttribute('src')),
    items: document.querySelectorAll('.pitem').length,
    hasSide: !!document.querySelector('#side'),
    composer: !!document.querySelector('#idea2')
  }));
  log.push('app DOM=' + JSON.stringify(dom));
  log.push('app bad=' + JSON.stringify(bad));

  const bad2 = [];
  p.on('response', (r) => { if (r.status() >= 400) bad2.push(r.status() + ' ' + r.url().replace(BASE, '')); });
  await p.goto(BASE + '/?sharecode=ABC123', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const dom2 = await p.evaluate(() => ({
    css: Array.from(document.querySelectorAll('link[rel=stylesheet]')).map((e) => e.getAttribute('href')),
    js: Array.from(document.querySelectorAll('script[src]')).map((e) => e.getAttribute('src')),
    navHref: document.querySelector('a[href*="/app"]') && document.querySelector('a[href*="/app"]').getAttribute('href'),
    h1: (document.querySelector('.hero h1') || {}).innerText
  }));
  log.push('home DOM=' + JSON.stringify(dom2));

  // 无 sharecode 时也要正常
  const bad3 = [];
  p.on('response', (r) => { if (r.status() >= 400) bad3.push(r.status() + ' ' + r.url().replace(BASE, '')); });
  await p.goto(BASE + '/app', { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  const dom3 = await p.evaluate(() => ({
    js: Array.from(document.querySelectorAll('script[src]')).map((e) => e.getAttribute('src')),
    composer: !!document.querySelector('#idea2')
  }));
  log.push('plain app=' + JSON.stringify(dom3) + ' bad=' + JSON.stringify(bad3));

  log.push('home bad=' + JSON.stringify(bad2));
  fs.writeFileSync(OUT + 'inj.json', JSON.stringify(log, null, 2));
  await b.close();
})().catch((e) => fs.writeFileSync(OUT + 'inj.err', e.stack, 'utf8'));
