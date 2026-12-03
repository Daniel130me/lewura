// Debug the four failures: escrow release, own-link banner, tier gate modal, admin agents tab.
const { chromium } = require('/home/z/.npm-global/lib/node_modules/playwright');
const BASE = 'http://localhost:3000';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR:', String(e).slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url().slice(0, 110)); });

  const login = async (email) => {
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.click('.ha [data-auth=login]');
    await page.waitForSelector('#a_email');
    await page.fill('#a_email', email);
    await page.fill('#a_pw', 'LewuraDemo123!');
    await page.click('#auf button.abtn');
    await page.waitForTimeout(2000);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  };

  // 1. own-link banner
  await login('demo.agent@lewura.test');
  await page.evaluate(() => { location.hash = '#/agent'; });
  await page.waitForTimeout(1500);
  console.log('own code stored:', await page.evaluate(() => localStorage.getItem('lw_own_agent')));
  await page.evaluate(() => { location.hash = '#/stay/0?agent=LW-A-DEMO'; });
  await page.waitForTimeout(1500);
  const t1 = await page.textContent('#pg');
  console.log('1. own-link banner present:', t1.includes('Your own link'), '| chip:', (t1.match(/Your own link[^<]*/) || ['none'])[0]);

  // 2. tier gate modal
  await page.evaluate(() => { KYC.tier = 1; KYC.loaded = 1; });
  await page.evaluate(() => { location.hash = '#/agent'; });
  await page.waitForTimeout(700);
  await page.click('[data-agadd]');
  await page.waitForTimeout(800);
  const md = await page.textContent('#md');
  console.log('2. modal open:', await page.evaluate(() => document.querySelector('#ov').classList.contains('on')), '| text:', md.slice(0, 150).replace(/\s+/g, ' '));

  // 3. escrow release as demo.guest
  await page.evaluate(() => LWAPI.send('/api/auth/v1/logout', 'POST', {}).catch(() => {}));
  await login('demo.guest@lewura.test');
  const bk = await page.evaluate(() => (BK || []).map(b => ({ id: b.id, escrow: b.escrow, st: b.st, stay: b.stay })));
  console.log('3. guest bookings:', JSON.stringify(bk).slice(0, 300));
  const held = bk.find(b => b.escrow === 'HELD');
  if (held) {
    const rel = await page.evaluate(async (id) => {
      try { return await LWAPI.send('/api/bookings/' + encodeURIComponent(id) + '/release', 'POST', {}); }
      catch (e) { return { ERR: String(e).slice(0, 200) }; }
    }, held.id);
    console.log('3. release response:', JSON.stringify(rel).slice(0, 250));
  }
  await browser.close();
})();
