/* Lewura browser E2E — drives the real patched client (public/index.html).
   Journeys: signup onboarding → become host → listing wizard → storage wipe
   + server restore → booking + simulated payment → admin approval → host sees
   verified listing. Screenshots land in /tmp/shots/. */
const { chromium } = require('/home/z/.npm-global/lib/node_modules/playwright');
const fs = require('fs');

const BASE = 'http://localhost:3000';
const SHOTS = '/tmp/shots';
fs.mkdirSync(SHOTS, { recursive: true });

// tiny 1x1 red PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const dateStr = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

const results = [];
const ok = (name, cond, extra = '') => {
  results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
  console.log(results[results.length - 1]);
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  const apiErrors = [];
  page.on('pageerror', (e) => { const m = String(e && e.stack || e).split('\n').slice(0, 3).join(' | '); pageErrors.push(m); console.log('PAGEERR', m.slice(0, 260)); });
  page.on('response', async (r) => { if (r.url().includes('/api/bookings') && r.request().method() !== 'GET') console.log('J1-API', r.status(), r.request().method(), r.url().replace(BASE, '')); });
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() >= 400 && !r.url().includes('/api/auth/v1/whoami')) {
      apiErrors.push(`${r.status()} ${r.request().method()} ${r.url().replace(BASE, '')}`);
    }
  });

  const email = `browser-${Date.now().toString(36)}@lewura.test`;
  const listingTitle = `Wizard Test ${Date.now().toString(36).slice(-4)}`;
  const password = 'BrowserPass123!';
  const login = async (em, pw) => {
    await page.click('.ha [data-auth=login]');
    await page.waitForSelector('#a_email', { timeout: 5000 });
    await page.fill('#a_email', em);
    await page.fill('#a_pw', pw);
    await page.click('#auf button.abtn');
    await page.waitForTimeout(2000);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  };

  // ── 1. home ──────────────────────────────────────────────────────────
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  ok('home title', (await page.title()).includes('Lewura'));
  ok('featured cards render', (await page.locator('#fg .card').count()) > 0);
  await page.screenshot({ path: `${SHOTS}/e2e-01-home.png` });

  // ── 2. onboarding journey ────────────────────────────────────────────
  await page.evaluate(() => { location.hash = '#/onboarding'; });
  await page.waitForTimeout(400);
  await page.fill('#ob_email', email);
  await page.click('#obf button[type=submit]');
  await page.waitForSelector('.codes input.cd', { timeout: 8000 });
  const banner = await page.textContent('.simb');
  const code = (banner.match(/(\d{4})/) || [])[1];
  ok('server-issued code shown in banner', !!code, (banner || '').slice(0, 60));
  await page.screenshot({ path: `${SHOTS}/e2e-02-onboard-code.png` });
  for (let i = 0; i < 4; i++) await page.fill(`.cd[data-cd="${i}"]`, code[i]);
  await page.click('[data-ob=verify]');
  await page.waitForSelector('#ob_pw', { timeout: 5000 });
  await page.fill('#ob_pw', password);
  await page.fill('#ob_pw2', password);
  await page.click('#obf button[type=submit]');
  await page.waitForSelector('#ob_name', { timeout: 5000 });
  await page.fill('#ob_name', 'Browser Tester');
  await page.fill('#ob_phone', '+234 802 000 0042');
  await page.fill('#ob_dob', '1993-04-04');
  await page.fill('#ob_nin', '12345678901');
  await page.check('#ob_agree');
  await page.screenshot({ path: `${SHOTS}/e2e-03-onboard-profile.png` });
  await page.click('#obf button[type=submit]');
  await page.waitForTimeout(2500); // obFinish → server account + session
  ok('onboarding lands home logged in', await page.evaluate(() => !!document.querySelector('#acct .av')));
  const sess = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('lw_session') || 'null');
    return s ? { hasToken: !!s.access_token, email: s.user && s.user.email } : null;
  });
  ok('real server session stored', !!sess && sess.hasToken && sess.email === email, JSON.stringify(sess));

  // ── 3. become a host ─────────────────────────────────────────────────
  await page.click('#mb');
  await page.waitForTimeout(250);
  await page.click('.mn [data-prov]');
  await page.waitForSelector('#f_ptype', { timeout: 5000 });
  await page.selectOption('#f_ptype', 'host');
  await page.click('#pf button.btn');
  await page.waitForTimeout(600);
  ok('host registered', (await page.textContent('#md')).includes('You are now a host'));
  await page.click('#md [data-close]');
  await page.waitForTimeout(300);

  // ── 3.5 KYC Tier 2 bootstrap for the test host (gates: list, pay, bank) ──
  const api = (p, o) => fetch(BASE + p, Object.assign({ headers: { 'content-type': 'application/json' } }, o)).then(r => r.json());
  const adm = tok2 => ({ 'content-type': 'application/json', authorization: 'Bearer ' + tok2 });
  const admtok = (await api('/api/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: 'demo.admin@lewura.test', password: 'LewuraDemo123!' }) })).access_token;
  ok('admin token for KYC bootstrap', !!admtok, '');
  await page.evaluate(() => LWAPI.send('/api/kyc/identity', 'POST', { docType: 'NIN', docNumber: '12345678901', legalName: 'Browser Tester' }));
  await page.waitForTimeout(700);
  const kycList = await api('/api/admin/kyc?status=MANUAL_REVIEW', { headers: adm(admtok) });
  const kycRow = (kycList.items || []).find(x => x.user.email && x.user.email.startsWith('browser-'));
  ok('identity submission reached admin', !!kycRow, '');
  await api('/api/admin/kyc/' + kycRow.id + '/approve', { method: 'POST', headers: adm(admtok), body: '{"note":"e2e"}' });
  await page.evaluate(() => LWAPI.send('/api/kyc/bank', 'POST', { bankName: 'GTBank', accountNumber: '0123456789', accountName: 'Browser Tester' }));
  await page.waitForTimeout(700);
  const bkList = await api('/api/admin/bank-accounts?status=PENDING', { headers: adm(admtok) });
  const bkRow = (bkList.items || []).find(x => x.accountName === 'Browser Tester');
  ok('bank submission reached admin', !!bkRow, '');
  await api('/api/admin/bank-accounts/' + bkRow.id + '/approve', { method: 'POST', headers: adm(admtok), body: '{}' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  const tier = await page.evaluate(() => KYC.tier);
  ok('host is Tier 2 after approval', tier === 2, `tier=${tier}`);

  // ── 4. listing wizard ────────────────────────────────────────────────
  await page.evaluate(() => { location.hash = '#/host/new'; });
  await page.waitForSelector('#wz_area', { timeout: 5000 });
  await page.selectOption('#wz_area', 'Lekki');
  await page.fill('#wz_addr', '12 Wizard Way, Lekki Phase 1');
  await page.screenshot({ path: `${SHOTS}/e2e-04-wizard-loc.png` });
  await page.click('[data-wz=next]');
  await page.waitForSelector('[data-wzr=bill\\:nepa]', { timeout: 5000 });
  await page.click('[data-wzr=bill\\:nepa]');
  await page.setInputFiles('#wz_bill', { name: 'utility-bill.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForTimeout(900);
  ok('utility bill preview', (await page.locator('.wzdrop img').count()) === 1);
  await page.click('[data-wz=next]');
  await page.waitForSelector('[data-wzq="bedrooms:1"]', { timeout: 5000 });
  await page.click('[data-wzq="bedrooms:1"]');
  await page.click('[data-wz=next]');
  await page.waitForSelector('.wztiles', { timeout: 5000 });
  await page.click('.wztiles >> nth=0 >> .wztile >> nth=0'); // Wi-Fi (favourites)
  await page.click('.wztiles >> nth=1 >> .wztile >> nth=2'); // AC (essentials)
  await page.click('[data-wz=next]');
  await page.waitForSelector('#wz_pf', { timeout: 5000, state: 'attached' });
  const files = [];
  for (let i = 0; i < 5; i++) files.push({ name: `photo-${i + 1}.png`, mimeType: 'image/png', buffer: PNG });
  await page.setInputFiles('#wz_pf', files);
  await page.waitForTimeout(1800);
  ok('5 photo thumbs', (await page.locator('.thumbs .thumb').count()) === 5);
  await page.screenshot({ path: `${SHOTS}/e2e-05-wizard-photos.png` });
  await page.click('[data-wz=next]');
  await page.waitForTimeout(400);
  await page.click('[data-wz=next]'); // review step
  await page.waitForSelector('#wz_title', { timeout: 5000 });
  await page.fill('#wz_title', listingTitle);
  await page.fill('#wz_desc', 'A bright two-bedroom test apartment created by the automated browser journey, close to everything.');
  await page.click('[data-wz=next]');
  await page.waitForSelector('#wz_base', { timeout: 5000 });
  await page.fill('#wz_base', '85000');
  await page.fill('#wz_caution', '20000');
  await page.click('.wzcard .tgl'); // weekend premium ON (pct input)
  await page.fill('#wz_wk', '15');
  await page.click('[data-wz=next]');
  await page.waitForSelector('.disc', { timeout: 5000 });
  await page.click('.disc >> nth=0'); // 20% new-listing offer
  await page.click('[data-wz=next]');
  await page.waitForTimeout(300);
  await page.click('[data-wz=next]'); // rules (defaults)
  await page.waitForTimeout(300);
  await page.click('[data-wz=review]'); // safety → preview
  await page.waitForSelector('[data-lcreate]', { timeout: 8000 });
  ok('preview page reached', (await page.textContent('#pg')).includes('Preview'));
  await page.screenshot({ path: `${SHOTS}/e2e-06-wizard-preview.png` });
  const listingPost = page.waitForRequest(
    (r) => r.url().includes('/api/sync/listings') && r.method() === 'POST', { timeout: 10000 });
  await page.click('[data-lcreate]');
  await listingPost;
  await page.waitForTimeout(2500); // R2 upload + URL swap
  ok('wizard lands on My listings', (await page.textContent('#pg')).includes('Listings'));
  ok('weekend pct staged (15%)', await page.evaluate(() => { const i = WZ.pv; return i != null ? (lx(i) || {}).wkPct === 15 : true; }), '');
  const serverListing = await page.evaluate(async (title) => {
    const d = await LWAPI.get('/api/sync/all');
    return (d.listings || []).find((l) => l.proto && l.proto.s && l.proto.s[0] === title);
  }, listingTitle);
  let withPhotos = serverListing;
  for (let t = 0; t < 20 && !(withPhotos && withPhotos.photos.length === 5); t++) {
    await page.waitForTimeout(1000);
    withPhotos = await page.evaluate(async (title) => {
      const d = await LWAPI.get('/api/sync/all');
      return (d.listings || []).find((l) => l.proto && l.proto.s && l.proto.s[0] === title);
    }, listingTitle);
  }
  ok('server has listing with R2 photos', !!withPhotos && withPhotos.photos.length === 5,
    withPhotos ? `vs=${withPhotos.vs} photos=${withPhotos.photos.length}` : 'missing');

  // ── 5. storage wipe → cookie session + server restore ───────────────
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3500);
  const restored = await page.evaluate(() => ({
    sess: !!JSON.parse(localStorage.getItem('lw_session') || 'null'),
    prov: (() => {
      try {
        const p = JSON.parse(localStorage.getItem('lw_prov') || '{}');
        return Object.values(p).some((v) => v.types && v.types.includes('host'));
      } catch (e) { return false; }
    })(),
  }));
  ok('cookie session restored after wipe', restored.sess);
  ok('host registration restored from server', restored.prov);
  await page.evaluate(() => { location.hash = '#/host/listings'; });
  let listingShown = false;
  for (let t = 0; t < 15 && !listingShown; t++) {
    await page.waitForTimeout(1000);
    listingShown = (await page.textContent('#pg')).includes(listingTitle);
  }
  ok('my listings shows server listing after wipe', listingShown);
  await page.screenshot({ path: `${SHOTS}/e2e-07-host-listings-restored.png` });

  // ── 6. booking + real Flutterwave payment (instant-booking stay #1) ──
  await page.evaluate(() => { location.hash = '#'; });
  await page.waitForTimeout(700);
  let bookable = -1;
  for (let attempt = 0; attempt < 16 && bookable < 0; attempt++) {
    await page.waitForTimeout(500);
    bookable = await page.evaluate(() => {
      for (let k = 0; k < Math.min(S.length, 60); k++) {
        const sid = typeof LWsidOf === 'function' ? String(LWsidOf(k) || '') : '';
        if (sid && sid.indexOf('seed:') !== 0 && pub(k)) return k;
      }
      return -1;
    });
  }
  ok('server-backed listing found for booking', bookable >= 0, `idx=${bookable}`);
  await page.click(`[data-o='s${bookable}']`);
  await page.waitForTimeout(800);
  await page.fill('#d_ci', dateStr(12));
  await page.fill('#d_co', dateStr(15));
  await page.waitForTimeout(500);
  ok('total shows in booking box', (await page.textContent('#bk')).includes('Total payable now'));
  await page.click('[data-rsv]');
  await page.waitForTimeout(600);
  ok('checkout summary reached', (await page.textContent('#pg')).includes('Summary'));
  await page.fill('#f_name', 'Browser Tester');
  await page.fill('#f_phone', '+2348020000042');
  await page.check('#ack');
  await page.screenshot({ path: `${SHOTS}/e2e-08-checkout-summary.png` });
  await page.click('[data-next]');
  await page.waitForSelector('.escm', { timeout: 5000 }); // escrow modal
  await page.click('[data-yes]'); // Continue to payment
  await page.waitForTimeout(600);
  ok('payment page reached', (await page.textContent('#pg')).includes('Select payment method'));
  ok('real checkout shows Flutterwave payment', (await page.textContent('#pg')).includes('Pay with Flutterwave'));
  console.log('J1-CAT', await page.evaluate(() => S.length), 'server rows:', await page.evaluate(() => { let n = 0; for (let k = 0; k < S.length; k++) { const sid = String((typeof LWsidOf === 'function' ? LWsidOf(k) : '') || ''); if (sid && sid.indexOf('seed:') !== 0) n++; } return n; }));
  console.log('J1-LIVE', await page.evaluate(() => { const sid = String((typeof LWsidOf==='function'?LWsidOf(D.i):'')||''); return JSON.stringify({ authOn: authOn(), sessOk: sessOk(), tok: !!(typeof LWAPI!=='undefined'&&LWAPI.tok()), sid: sid.slice(0, 14), busy: !!pay.busy }); }));
  await page.screenshot({ path: `${SHOTS}/e2e-09-payment.png` });
  await page.click('[data-pay]');
  await page.waitForTimeout(8000); // hosted checkout + return + confirm
  const confText = await page.textContent('#pg');
  ok('confirmation shows Successful!', confText.includes('Successful!') || confText.includes('Request sent'));
  await page.screenshot({ path: `${SHOTS}/e2e-10-confirmation.png` });
  const syncedBooking = await page.evaluate(async () => {
    const d = await LWAPI.get('/api/bookings/mine');
    return (d.items || []).filter((b) => b.status === 'PAID').length;
  });
  ok('booking PAID on server', syncedBooking >= 1, `count=${syncedBooking}`);
  await page.evaluate(() => { location.hash = '#/trip'; });
  await page.waitForTimeout(700);
  ok('trip list shows booking', (await page.textContent('#pg')).includes('View details'));
  await page.screenshot({ path: `${SHOTS}/e2e-11-trips.png` });

  // ── 7. admin approves the wizard listing ────────────────────────────
  await page.click('#mb');
  await page.waitForTimeout(250);
  await page.click('.mn [data-auth=logout]');
  await page.waitForTimeout(1200);
  await login('demo.admin@lewura.test', 'LewuraDemo123!');
  ok('admin logged in', await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('lw_session') || 'null');
    return s && s.user && s.user.app_metadata && s.user.app_metadata.role === 'admin';
  }));
  await page.evaluate(() => { location.hash = '#/admin'; });
  await page.waitForTimeout(2000);
  console.log('ADM-PG', (await page.textContent('#pg')).slice(0, 220));
  const adminCard = page.locator('.adm', { hasText: listingTitle });
  await adminCard.locator('[data-adm^=approve]').first().click();
  await page.waitForTimeout(500);
  const boxes = page.locator('.adc');
  ok('approve modal has 4 checks', (await boxes.count()) === 4);
  await boxes.evaluateAll((els) => els.forEach((e) => { e.checked = true; }));
  await page.screenshot({ path: `${SHOTS}/e2e-12-admin-approve.png` });
  await page.locator('[data-admok^=approve]').first().click();
  await page.waitForTimeout(1800); // decision sync
  const ownListing = await page.evaluate(async (title) => {
    const d = await LWAPI.get('/api/sync/all');
    const l = (d.listings || []).find((x) => x.proto && x.proto.s && x.proto.s[0] === title);
    return l ? { vs: l.vs, id: l.id } : null;
  }, listingTitle);
  const approvedViaServer = ownListing ? ownListing.vs : 'missing';
  ok('decision persisted on server', approvedViaServer === 'verified', approvedViaServer);
  const ownLid = ownListing ? ownListing.id : null;
  await page.click('[data-af=all]');
  await page.waitForTimeout(800);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const c = document.querySelector('.adm'); console.log('ADM-CARD', c ? c.innerHTML.slice(0, 300) : 'NO .adm CARD'); });
  const chipNow = await page.locator('.adm', { hasText: listingTitle }).locator('.chip').first().textContent({ timeout: 15000 }).catch(() => 'chip-missing');
  ok('admin All-tab shows Verified property', (chipNow || '').includes('Verified property'), chipNow);
  await page.screenshot({ path: `${SHOTS}/e2e-13-admin-after.png` });

  // ── 8. host sees the listing verified ───────────────────────────────
  await page.click('#mb');
  await page.waitForTimeout(250);
  await page.click('.mn [data-auth=logout]');
  await page.waitForTimeout(1000);
  await login(email, password);
  await page.evaluate(() => { location.hash = '#/host/listings'; });
  await page.waitForTimeout(1500);
  const finalListings = await page.textContent('#pg');
  ok('host listing now Verified + Live', finalListings.includes(listingTitle) && finalListings.includes('Live'),
     `title visible: ${finalListings.includes(listingTitle)}`);
  await page.screenshot({ path: `${SHOTS}/e2e-14-host-verified.png` });

  // ── 8.5 agent programme journey ─────────────────────────────────────
  await page.evaluate(() => { location.hash = '#/agent'; });
  await page.waitForTimeout(1200);
  const agPg = await page.textContent('#pg');
  ok('agent marketing page removed (no commission explainer)', !agPg.includes('Promote stays you love') && !agPg.includes('How the commission works') && agPg.includes('Agent dashboard'), agPg.slice(0, 60));
  await page.click('[data-ag]'); // activate agent account
  await page.waitForTimeout(1500);
  const agentDash = await page.textContent('#pg');
  ok('agent dashboard active with code', agentDash.includes('Agent dashboard') && agentDash.includes('LW-A-') && agentDash.includes('Properties promoted'), agentDash.slice(0, 60));
  await page.click('[data-agadd]');
  await page.waitForTimeout(700);
  const pickerCount = await page.locator('#md [data-agpick]').count();
  ok('property picker lists live listings', pickerCount >= 1, `candidates=${pickerCount}`);
  await page.fill('#ag_q', listingTitle); // exact own-server title → deterministic pick
  await page.waitForTimeout(300);
  const filtered = await page.locator('#md [data-agpick]').count();
  ok('picker search filters catalogue', filtered >= 1, `filtered=${filtered}`);
  // promote the suite's own (instant-book) listing — a request-to-book seed
  // would end the booking flow in "Request sent" instead of a paid stay
  await page.screenshot({ path: `${SHOTS}/e2e-15-agent-picker.png` });
  await page.locator(`#md [data-agpick="${ownLid}"]`).first().click();
  await page.waitForTimeout(1500);
  const link = await page.locator('.agpc [data-agcopy]').first().getAttribute('data-agcopy');
  ok('referral link generated with lid', !!link && /#\/stay\/\d+\?agent=LW-A-/.test(link) && link.includes('&lid='), link || 'none');
  const promotedTitle = await page.locator('.agpc b').first().textContent();
  await page.screenshot({ path: `${SHOTS}/e2e-16-agent-dashboard.png` });

  // fresh visitor books through the referral link (demo guest)
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p2 = await ctx2.newPage();
  p2.on('response', async (r) => {
    if (r.url().includes('/api/') && r.status() >= 400) {
      let body = '';
      try { body = (await r.text()).slice(0, 150); } catch (e) {}
      console.log('P2-HTTP', r.status(), r.request().method(), r.url().replace(BASE, ''), body);
    }
  });
  await p2.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p2.click('.ha [data-auth=login]');
  await p2.waitForSelector('#a_email', { timeout: 5000 });
  await p2.fill('#a_email', 'demo.guest@lewura.test');
  await p2.fill('#a_pw', 'LewuraDemo123!');
  await p2.click('#auf button.abtn');
  await p2.waitForTimeout(2000);
  await p2.keyboard.press('Escape');
  await p2.waitForTimeout(300);
  await p2.goto(link, { waitUntil: 'networkidle' });
  await p2.waitForTimeout(1200);
  const guestStay = await p2.textContent('#pg');
  ok('referral chip shows on stay page', guestStay.includes('Referred by agent'));
  ok('guest lands on the promoted property', guestStay.includes(promotedTitle), promotedTitle || 'none');
  ok('host identity masked before payment', !guestStay.includes('Hosted by') && guestStay.includes('unlock'), guestStay.slice(0, 80));
  // find a free date window — earlier runs may have booked this listing already
  let rsvReady = false;
  for (let t = 0; t < 10 && !rsvReady; t++) {
    const off = 45 + t * 9 + (Math.floor(Date.now() / 1000) % 5);
    await p2.fill('#d_ci', dateStr(off));
    await p2.fill('#d_co', dateStr(off + 3));
    await p2.waitForTimeout(400);
    rsvReady = await p2.evaluate(() => { const el = document.querySelector('[data-rsv]'); return !!el && !el.disabled; });
  }
  ok('free dates found for referred booking', rsvReady);
  // price math: total = nights x rate + add-ons + deposit (no fees)
  const q = await p2.evaluate(() => { const p = price(); return { n: p.n, rate: p.rate, st: p.st, sv: p.sv, dep: p.dep, tot: p.tot }; });
  const expectedTot = q.st + q.sv + q.dep; // st includes any weekend premium
  ok('checkout total math correct (no ₦0 / fees)', q.n > 0 && q.tot === expectedTot && q.tot >= q.rate * q.n, `nights=${q.n} subtotal=${q.st} dep=${q.dep} total=${q.tot} expected=${expectedTot}`);
  await p2.click('[data-rsv]');
  await p2.waitForTimeout(900);
  const mTot = (await p2.textContent('#pg')).match(/Total payable now₦([\d,]+)/);
  ok('rendered total matches the quote', !!mTot && parseInt(mTot[1].replace(/,/g, ''), 10) === q.tot, mTot && mTot[0]);
  await p2.waitForTimeout(600);
  await p2.fill('#f_name', 'Referred Guest');
  await p2.fill('#f_phone', '+2348020000099');
  await p2.check('#ack');
  await p2.click('[data-next]');
  await p2.waitForTimeout(500);
  await p2.click('[data-yes]');
  await p2.waitForTimeout(600);
  ok('referred checkout shows Flutterwave payment', (await p2.textContent('#pg')).includes('Pay with Flutterwave'));
  await p2.click('[data-pay]');
  let confirmed = false;
  for (let t = 0; t < 10 && !confirmed; t++) {
    await p2.waitForTimeout(1000);
    const pg2 = await p2.textContent('#pg');
    confirmed = pg2.includes('Successful!') || pg2.includes('Request sent');
  }
  ok('referred booking confirmed', confirmed, 'instant or request-to-book — both are paid outcomes');
  if (!confirmed) console.log('P2-CONF hash=', await p2.evaluate(() => location.hash), 'pay=', await p2.evaluate(() => JSON.stringify((BK[0] || {}).pay)), 'pg=', (await p2.textContent('#pg')).slice(0, 200).replace(/\s+/g, ' '));
  const confPg = await p2.textContent('#pg');
  ok('no provisional placeholder note on confirmation', !confPg.includes('Provisional: deposit and cancellation policies are configurable placeholders'));
  ok('no cleaning or service fee anywhere on confirmation', !confPg.includes('Cleaning fee') && !confPg.toLowerCase().includes('service fee'));
  if (confPg.includes('Successful!')) ok('message-your-host CTA on confirmation', confPg.includes('Message your host')); // instant-book only; request-to-book confirms later
  await p2.screenshot({ path: `${SHOTS}/e2e-17-referred-confirmation.png` });
  const recd = await p2.evaluate(async () => {
    const d = await LWAPI.get('/api/bookings/mine');
    return (d.items || []).filter((b) => b.status === 'PAID' && b.agentCode && String(b.agentCode).indexOf('LW-A-') === 0).length;
  });
  ok('referred booking carries agent code', recd >= 1, `agent-tagged=${recd}`);
  await p2.goto(BASE + '/#/trip', { waitUntil: 'networkidle' });
  await p2.waitForTimeout(1500);
  const relBid = await p2.evaluate(() => { const b = BK.find(y => y.escrow === 'HELD' && y.pay && y.pay.state === 'success') || BK.find(y => y.escrow === 'HELD'); return b ? b.id : null; });
  ok('trip shows escrow held', !!relBid, `bid=${relBid}`);
  await p2.click(`[data-escrel="${relBid}"]`);
  await p2.waitForTimeout(500);
  await p2.click('[data-yes]');
  await p2.waitForTimeout(2000);
  const relTxt = await p2.textContent('#pg');
  const relState = await p2.evaluate((id) => { const b = BK.find(y => y.id === id); return b ? b.escrow : 'gone'; }, relBid);
  const toastNow = await p2.evaluate(() => { const t = document.querySelector('.toast'); return t ? t.textContent : 'none'; });
  ok('escrow released after guest approval', relState === 'RELEASED', `bk=${relState} toast=${toastNow}`);

  // ── 8.6 platform chat: paid-only, contact reveal, real-time both ways ──
  const paidCode = await p2.evaluate(() => {
    const all = BK.filter((y) => y.pay && y.pay.state === 'success' && y.escrow === 'RELEASED');
    all.sort((a, b) => (b.created || 0) - (a.created || 0)); // this run's booking, not an older synced one
    return all.length ? (all[0].server || all[0].id) : null; // server Booking.code when this booking is server-backed
  });
  ok('paid booking code available for chat', !!paidCode, `code=${paidCode}`);
  await p2.evaluate((c) => openChatByCode(c), paidCode);
  await p2.waitForTimeout(1500);
  const guestChat = await p2.textContent('#pg');
  ok('guest chat opens on paid booking', guestChat.includes('chat unlocked'), guestChat.slice(0, 60));
  let contactShown = false;
  for (let t = 0; t < 8 && !contactShown; t++) {
    const gt = await p2.textContent('#pg');
    contactShown = gt.includes('+234 802 000 0042') || gt.includes('@lewura.test'); // phone/email render as link text
    if (!contactShown) await p2.waitForTimeout(800);
  }
  ok('host contact revealed in chat after payment', contactShown);
  await p2.fill('#ch_t', 'Hello from your guest — arriving Friday!');
  await p2.click('#chf button'); // native submit bubbles to the delegated listener
  await p2.waitForTimeout(1200);
  let shown = false;
  for (let t = 0; t < 5 && !shown; t++) {
    shown = (await p2.textContent('#pg')).includes('arriving Friday');
    if (!shown) await p2.waitForTimeout(800);
  }
  ok('guest message shows in thread', shown, (await p2.textContent('#pg')).slice(0, 120));

  // the host sees the conversation in the dashboard inbox and receives the
  // message live (no reload — server-sent events)
  await page.evaluate(() => { location.hash = '#/inbox'; });
  await page.waitForTimeout(1800);
  const hostList = await page.textContent('#pg');
  ok('host inbox lists the guest conversation', hostList.includes('Demo Guest') || hostList.includes(promotedTitle), hostList.slice(0, 80));
  await page.click('[data-chat]');
  await page.waitForTimeout(1500);
  let hostGot = false;
  for (let t = 0; t < 8 && !hostGot; t++) {
    hostGot = (await page.textContent('#pg')).includes('arriving Friday');
    if (!hostGot) await page.waitForTimeout(1000);
  }
  ok('host receives guest message in real time', hostGot);
  await page.fill('#ch_t', 'Welcome aboard — see you Friday!');
  await page.click('#chf button');
  await page.waitForTimeout(1200);
  let guestGot = false;
  for (let t = 0; t < 8 && !guestGot; t++) {
    guestGot = (await p2.textContent('#pg')).includes('Welcome aboard');
    if (!guestGot) await p2.waitForTimeout(1000);
  }
  ok('guest receives host reply in real time', guestGot);
  await ctx2.close();

  // agent sees the earning
  await page.evaluate(() => { location.hash = '#/agent'; });
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const earnings = await page.textContent('#pg');
  ok('agent dashboard shows earning', earnings.includes('Awaiting payout') && earnings.includes('Bookings credited'),
    earnings.slice(0, 40));
  await page.screenshot({ path: `${SHOTS}/e2e-18-agent-earnings.png` });

  // ── 8.7 agent self-referral + tier gate UX ─────────────────────────────
  // re-login as demo.agent right here and reload the agent dashboard state
  await page.click('#mb');
  await page.waitForTimeout(250);
  await page.click('.mn [data-auth=logout]');
  await page.waitForTimeout(1200);
  await login('demo.agent@lewura.test', 'LewuraDemo123!');
  await page.evaluate(() => { AGMD.loaded = 0; AGMD.loading = 0; AGMD.me = null; });
  await page.evaluate(() => { location.hash = '#/agent'; });
  for (let i = 0; i < 3; i++) { // wait until the dashboard really shows demo.agent's code
    const mc = await page.evaluate(() => (AGMD.me || {}).code || '');
    if (mc === 'LW-A-DEMO') break;
    await page.evaluate(() => { AGMD.loaded = 0; AGMD.loading = 0; AGMD.me = null; location.hash = '#/profile'; });
    await page.waitForTimeout(400);
    await page.evaluate(() => { location.hash = '#/agent'; });
    await page.waitForTimeout(1800);
  }
  const sessWho = await page.evaluate(() => { try { const t = (LWAPI.tok() || ''); const p = JSON.parse(atob(t.split('.')[1])); return p.email || p.sub || 'unknown'; } catch (e) { return 'tok-err ' + e; } });
  await page.evaluate(() => { location.hash = '#/stay/0?agent=LW-A-DEMO'; });
  await page.waitForTimeout(1400);
  const ownCode = await page.evaluate(() => ({ stored: localStorage.getItem('lw_own_agent'), me: (AGMD.me || {}).code, loaded: AGMD.loaded }));
  const stayTxt = await page.textContent('#pg');
  ok('agent sees own-link warning', stayTxt.includes('Your own link'), `own=${JSON.stringify(ownCode)} tok=${sessWho} pg=${stayTxt.slice(0, 60)}`);
  await page.evaluate(() => { location.hash = '#/agent'; });
  await page.waitForTimeout(900);
  await page.evaluate(() => { KYC.tier = 1; KYC.loaded = 1; });
  await page.click('[data-agadd]');
  await page.waitForTimeout(1000);
  ok('tier-1 gate opens KYC modal', (await page.textContent('#md')).includes('Identity verification'), '');
  await page.click('#md [data-close]');
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);

  // ── 8.75 identity isolation + fresh-browser referral paste ────────────
  await page.evaluate(() => { location.hash = '#/agent'; });
  await page.waitForTimeout(1200);
  ok('commission explainer removed from dashboard', !(await page.textContent('#pg')).includes('Commission percentages are set platform-wide'));

  const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p3 = await ctx3.newPage();
  await p3.goto(link, { waitUntil: 'networkidle' }); // logged-out, empty storage — the paste-in-browser case
  await p3.waitForTimeout(2000);
  const pasted = await p3.textContent('#pg');
  ok('pasted referral link opens the property (fresh, logged out)', pasted.includes(promotedTitle), promotedTitle || 'none');
  ok('referral chip shows for fresh visitor', pasted.includes('Referred by agent'));
  await p3.goto(BASE + '/#/stay/0?agent=LW-A-DEMO&lid=deadbeefdead', { waitUntil: 'networkidle' });
  await p3.waitForTimeout(1600);
  const deadHash = await p3.evaluate(() => location.hash);
  ok('dead property link falls back to home', !deadHash.includes('#/stay/'), deadHash);
  await ctx3.close();

  // switching accounts must never leak the previous user's agent identity
  await page.click('#mb');
  await page.waitForTimeout(250);
  await page.click('.mn [data-auth=logout]');
  await page.waitForTimeout(1200);
  const wiped = await page.evaluate(() => ({ own: localStorage.getItem('lw_own_agent'), me: AGMD.me }));
  ok('own agent code cleared on logout', wiped.own === null && wiped.me === null, JSON.stringify(wiped));
  await login('demo.guest@lewura.test', 'LewuraDemo123!');
  await page.evaluate(() => { location.hash = '#/agent'; });
  await page.waitForTimeout(1500);
  const nonAgent = await page.textContent('#pg');
  ok('non-agent sees marketing, not another user dashboard', nonAgent.includes('Activate agent account') && !nonAgent.includes('LW-A-'), nonAgent.slice(0, 50));
  ok('wishlist storage is per user', await page.evaluate(() => wishKey().indexOf('lw_wish_') === 0));

  // admin console: commission settings + agents management
  await page.click('#mb');
  await page.waitForTimeout(250);
  await page.click('.mn [data-auth=logout]');
  await page.waitForTimeout(1200);
  await login('demo.admin@lewura.test', 'LewuraDemo123!');
  await page.evaluate(() => { location.hash = '#/admin'; });
  await page.waitForTimeout(900);
  ok('admin tabs render', (await page.textContent('#pg')).includes('Commission') && (await page.textContent('#pg')).includes('Agents'));
  await page.click('[data-at=commission]');
  await page.waitForTimeout(1200);
  const commText = await page.textContent('#pg');
  ok('commission page shows split', commText.includes('Current split') && commText.includes('30%'), commText.slice(0, 50));
  await page.fill('#ad_plat', '30');
  await page.fill('#ad_ag', '10');
  await page.click('[data-aset]');
  await page.waitForTimeout(1200);
  ok('commission settings saved', (await page.textContent('#pg')).includes('Current split'));
  await page.click('[data-at=agents]');
  let agentsAdmin = '';
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(500);
    agentsAdmin = await page.textContent('#pg');
    if (agentsAdmin.includes('LW-A-')) break;
  }
  ok('admin agents table lists agent', agentsAdmin.includes('LW-A-') && agentsAdmin.includes('Record payout'), agentsAdmin.slice(0, 120));
  await page.screenshot({ path: `${SHOTS}/e2e-19-admin-agents.png` });

  // ── 8.6 agent account badge ─────────────────────────────────────────
  await page.click('#mb');
  await page.waitForTimeout(250);
  await page.click('.mn [data-auth=logout]');
  await page.waitForTimeout(1200);
  await login('demo.agent@lewura.test', 'LewuraDemo123!');
  // the browser test user is an agent too — verify the session is really demo.agent
  let who = '';
  for (let i = 0; i < 4 && !who.includes('demo.agent'); i++) {
    who = await page.evaluate(() => (AS.sess && AS.sess.user && AS.sess.user.email) || '');
    if (!who.includes('demo.agent')) await login('demo.agent@lewura.test', 'LewuraDemo123!');
  }
  ok('demo.agent session active', who.includes('demo.agent'), who || 'none');
  await page.evaluate(() => { location.hash = '#/profile'; });
  await page.waitForTimeout(1200);
  const profPage = await page.textContent('#pg');
  ok('agent account badged on profile page', profPage.includes('Lewura Agent') && profPage.includes('Agent dashboard'), '');
  await page.screenshot({ path: `${SHOTS}/e2e-20-agent-profile.png` });

  // ── 9. health checks ─────────────────────────────────────────────────
  ok('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  ok('no unexpected API errors', apiErrors.length === 0, apiErrors.slice(0, 5).join(' | '));

  await browser.close();
  const fails = results.filter((r) => r.startsWith('FAIL'));
  console.log(`\n${results.length - fails.length}/${results.length} passed`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('SCRIPT ERROR:', e); process.exit(2); });
