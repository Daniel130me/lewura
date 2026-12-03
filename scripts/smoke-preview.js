// Smoke: load the site, log in as the demo agent, confirm the agent badge renders.
const { chromium } = require('/home/z/.npm-global/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('response', (r) => { if (r.status() === 401) console.log('401 URL:', r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 30000 });
  const title = await page.title();
  const cards = await page.locator('.card, [class*=stay], article').count();

  await page.click('.ha [data-auth=login]');
  await page.waitForTimeout(600);
  await page.waitForSelector('#a_email', { timeout: 5000 });
  await page.fill('#a_email', 'demo.agent@lewura.test');
  await page.fill('#a_pw', 'LewuraDemo123!');
  await page.click('#auf button.abtn');
  await page.waitForTimeout(2000);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { location.hash = '#/profile'; });
  await page.waitForTimeout(1200);
  const prof = await page.textContent('#pg');

  console.log('title:', title);
  console.log('home cards:', cards);
  console.log('badge on profile:', prof.includes('Lewura Agent') ? 'YES' : 'NO');
  console.log('console/page errors:', errs.length ? errs.slice(0, 5) : 'none');
  await browser.close();
  process.exit(errs.length === 0 && prof.includes('Lewura Agent') ? 0 : 1);
})();
