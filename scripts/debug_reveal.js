/* eslint-disable no-console */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror:', String(e).slice(0, 200)));
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  const info = await page.evaluate(() => ({
    rv: document.querySelectorAll('.rv').length,
    rvOn: document.querySelectorAll('.rv.on').length,
    cards: document.querySelectorAll('.card').length,
    cardHtml: document.querySelector('.card')?.outerHTML.slice(0, 120) ?? 'none',
    fgChildren: document.getElementById('fg')?.children.length ?? 0,
  }));
  console.log(JSON.stringify(info, null, 2));
  await browser.close();
})();
