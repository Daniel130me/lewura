/* eslint-disable no-console */
const { chromium } = require('playwright');

/** Focused debug: signup through the password step, dumping state. */
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror:', String(e).slice(0, 150)));
  page.on('response', (r) => {
    if (r.url().includes('/api/auth') && r.request().method() !== 'GET') {
      console.log('API', r.request().method(), r.url().split('/api')[1], '→', r.status());
    }
  });

  const email = `dbg2-${Date.now().toString(36)}@lewura.test`;
  await page.goto('http://localhost:3000/signup', { waitUntil: 'networkidle' });
  await page.fill('input[type=email]', email);
  await page.click('button:has-text("Continue")');
  const banner = await page.waitForSelector('.simb', { timeout: 8000 });
  const code = (await banner.textContent()).match(/\b(\d{4})\b/)[1];
  for (let i = 0; i < 4; i++) await page.fill(`.cd[data-cd="${i}"]`, code[i]);
  await page.click('button:has-text("Verify")');
  await page.waitForTimeout(1500);
  console.log('after verify, step visible:', await page.evaluate(() => document.querySelector('.obh')?.textContent));
  const pwInput = await page.locator('input[autocomplete="new-password"]').count();
  console.log('new-password inputs:', pwInput);
  await page.fill('input[autocomplete="new-password"] >> nth=0', 'Str0ngPassw0rd!');
  await page.fill('input[placeholder="Re-enter your password"]', 'Str0ngPassw0rd!');
  await page.click('button:has-text("Sign up")');
  await page.waitForTimeout(2500);
  console.log('after signup click, header:', await page.evaluate(() => document.querySelector('.obh')?.textContent));
  console.log('error text:', await page.evaluate(() => document.querySelector('.aerr')?.textContent ?? 'none'));
  await page.screenshot({ path: '/tmp/e2e/debug-signup.png' });
  await browser.close();
})();
