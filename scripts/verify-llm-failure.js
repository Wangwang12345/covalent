'use strict';
/* 失败路径：模型调用失败时，必须清晰提示、按钮恢复，且不写入伪造文件。 */
const { chromium } = require('playwright-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:3300';

(async () => {
  const report = { checks: {}, errors: [] };
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));

    // 让模型对话接口返回模拟的配额耗尽错误
    await page.route('**/.cloud/llm/chat/completions', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'quota_exhausted', message: '额度不足' } }),
      });
    });

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    // 清空历史会话基线，确保 .rcard 计数只反映本次发送结果
    await page.click('#newChat');
    await page.waitForSelector('.welcome', { timeout: 5000 });
    await page.fill('#input', '做一个博客首页');
    await page.click('#sendBtn');

    // 等待发送按钮恢复（证明没有卡住）
    await page.waitForFunction(() => {
      var b = document.querySelector('#sendBtn');
      return b && !b.disabled;
    }, { timeout: 60000 });

    const toasts = await page.locator('#toasts').innerText();
    report.checks.errorToast = toasts.length > 0;
    report.checks.toastText = toasts.slice(0, 160);
    report.checks.buttonRecovered = !(await page.locator('#sendBtn').isDisabled());
    report.checks.hintReset = /Enter 发送/.test(await page.locator('#hint').innerText());
    report.checks.noFakeCard = await page.locator('.rcard').count() === 0;
  } catch (e) {
    report.errors.push(e.stack || String(e));
  } finally {
    await browser.close();
  }
  report.pass = !report.errors.length && report.checks.errorToast && report.checks.buttonRecovered &&
    report.checks.hintReset && report.checks.noFakeCard;
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
})();
