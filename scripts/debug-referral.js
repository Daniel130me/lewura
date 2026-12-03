// Debug: open a referral link as a signed-in guest and dump what renders.
const { chromium } = require('/home/z/.npm-global/lib/node_modules/playwright');

const LID = process.argv[2];
const LINK = process.argv[3] || `http://localhost:3000/#/stay/0?agent=LW-A-DEMO&lid=${LID}`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR:', String(e).slice(0, 300)));
  page.on('console', (m) => { if (['error','warning'].includes(m.type())) console.log('CONSOLE:', m.text().slice(0, 300)); });
  page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });

  page.on('request', (r) => {
    if (r.url().includes('/api/listings/')) console.log('REQ ' + r.url() + ' type=' + r.resourceType() + ' frame=' + r.frame().url().slice(0, 80));
  });
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.click('.ha [data-auth=login]');
  await page.waitForSelector('#a_email', { timeout: 5000 });
  await page.fill('#a_email', 'demo.guest@lewura.test');
  await page.fill('#a_pw', 'LewuraDemo123!');
  await page.click('#auf button.abtn');
  await page.waitForTimeout(2000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  await page.addInitScript(() => { console.warn('INIT-RAN');
    const of = window.fetch;
    window.fetch = function (u, ...a) {
      if (String(u).includes('/api/listings/')) console.warn('FETCH ' + u + ' STACK ' + new Error().stack.split('\n').slice(1, 5).join(' | '));
      return of.call(this, u, ...a);
    };
    const oe = window.encodeURIComponent;
    window.encodeURIComponent = function (x) { const r = oe.call(this, x); if (r && r.length < 6) console.warn('ENC-SHORT ' + JSON.stringify(x) + ' -> ' + r + ' STACK ' + new Error().stack.split('\n').slice(1, 3).join(' | ')); return r; };
    const iv = setInterval(() => {
      if (typeof window.agLidOpen === 'function' && !window.__agpatched) {
        window.__agpatched = 1;
        clearInterval(iv);
        const oa = window.agLidOpen;
        window.agLidOpen = function (l) { console.warn('AGLIDOPEN ' + JSON.stringify(l) + (String(l).length !== 25 ? ' SUSPICIOUS-LEN-' + String(l).length : '')); return oa.call(this, l); };
      }
    }, 3);
  });
  console.log('hash before goto:', await page.evaluate(() => location.hash));
  await page.goto(LINK, { waitUntil: 'networkidle' });
  console.log('hash after goto:', await page.evaluate(() => location.hash));
  await page.waitForTimeout(800);
  console.log('hash late:', await page.evaluate(() => location.hash));
  await page.waitForTimeout(2500);
  const txt = await page.textContent('#pg');
  console.log('URL:', page.url());
  console.log('PG TEXT (first 400):', txt.slice(0, 400).replace(/\s+/g, ' '));
  console.log('has #d_ci:', await page.locator('#d_ci').count());
  console.log('S length:', await page.evaluate(() => S.length));
  console.log('LIVE route() lid code:', await page.evaluate(() => { const t = route.toString(); const i = t.indexOf('lid='); return i < 0 ? 'NO-LID-CODE' : t.slice(Math.max(0, i - 80), i + 200); }));
  console.log('LIVE agLidOpen FULL:', await page.evaluate(() => window.agLidOpen.toString()));
  console.log('LWindexOf:', await page.evaluate(() => typeof LWindexOf));
  console.log('AGLID busy:', await page.evaluate(() => Object.keys(AGLID.busy)));
  console.log('D.i:', await page.evaluate(() => D.i));
  console.log('pub(D.i):', await page.evaluate(() => { try { return pub(D.i); } catch (e) { return 'ERR ' + e; } }));
  console.log('lx(D.i).sid:', await page.evaluate(() => { try { return lx(D.i) && lx(D.i).sid; } catch (e) { return 'ERR ' + e; } }));
  await browser.close();
})();
