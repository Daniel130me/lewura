/* eslint-disable no-console */
const { chromium } = require('playwright');

/**
 * Visual QA: screenshots of key pages through the running full-stack app
 * (frontend :3000 proxying to API :4000). Desktop 1440px + mobile 390px.
 */
const BASE = 'http://localhost:3000';
const OUT = '/tmp/shots';
const fs = require('fs');
fs.mkdirSync(OUT, { recursive: true });

async function shot(page, name, opts = {}) {
  // Scroll-reveal: walk the page so `rv` elements get their `.on` class
  // (same behaviour as the prototype) before capturing.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 500));
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: !!opts.full });
  console.log('shot', name);
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 160)}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 160)}`));

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await shot(page, '01-home', { full: true });

  await page.goto(`${BASE}/signup`, { waitUntil: 'networkidle' });
  await shot(page, '02-signup');

  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await shot(page, '03-login');

  // First stay detail
  const res = await page.request.get(`${BASE}/api/listings?type=STAY&limit=1`);
  const { items } = await res.json();
  await page.goto(`${BASE}/stay/${items[0].id}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await shot(page, '04-stay', { full: true });

  await page.goto(`${BASE}/services`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await shot(page, '05-services');

  await page.goto(`${BASE}/host/new`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await shot(page, '06-wizard');

  // Mobile pass
  const mp = await browser.newPage({ viewport: { width: 390, height: 844 } });
  mp.on('pageerror', (e) => errors.push(`m-pageerror: ${String(e).slice(0, 160)}`));
  await mp.goto(BASE, { waitUntil: 'networkidle' });
  await mp.waitForTimeout(1000);
  await shot(mp, '07-m-home');
  await mp.goto(`${BASE}/signup`, { waitUntil: 'networkidle' });
  await shot(mp, '08-m-signup');
  await mp.goto(`${BASE}/stay/${items[0].id}`, { waitUntil: 'networkidle' });
  await mp.waitForTimeout(700);
  await shot(mp, '09-m-stay');

  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();
