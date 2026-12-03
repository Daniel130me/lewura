// CDP-level trace: who initiates GET /api/listings/m ?
const { chromium } = require('/home/z/.npm-global/lib/node_modules/playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  cdp.on('Network.requestWillBeSent', (e) => {
    const u = e.request.url;
    if (u.includes('/api/listings/')) {
      console.log('CDP REQ:', u);
      console.log('  initiator:', JSON.stringify(e.initiator).slice(0, 600));
    }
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

  await page.goto('http://localhost:3000/#/stay/0?agent=LW-A-DEMO&lid=cmx7mqqex0012prtj2i3kkuka');
  await page.waitForTimeout(2500);
  console.log('final hash:', await page.evaluate(() => location.hash));
  const t0 = await page.textContent('#pg');
  console.log('stay title visible:', t0.slice(0, 160).replace(/\s+/g, ' '));
  await page.fill('#d_ci', new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 10));
  await page.fill('#d_co', new Date(Date.now() + 24 * 864e5).toISOString().slice(0, 10));
  await page.waitForTimeout(500);
  console.log('price/avail:', await page.evaluate(() => { try { return JSON.stringify({ n: price().n, av: avail(), Dg: D.g, ci: D.ci, co: D.co, cap: S[D.i][4] }); } catch (e) { return 'ERR ' + e; } }));
  await page.click('[data-rsv]');
  await page.waitForTimeout(1200);
  console.log('hash after reserve:', await page.evaluate(() => location.hash));
  console.log('sess:', await page.evaluate(() => { try { return JSON.stringify({ auth: authOn(), ok: sessOk(), u: AS.sess && AS.sess.user ? AS.sess.user.email : null }); } catch (e) { return 'ERR ' + e; } }));
  console.log('ov on:', await page.evaluate(() => document.querySelector('#ov').classList.contains('on')));
  const t1 = await page.textContent('#pg');
  console.log('after reserve:', t1.slice(0, 200).replace(/\s+/g, ' '));
  console.log('has #f_name:', await page.locator('#f_name').count());
  // re-trigger: log what route() actually passes to agLidOpen
  await page.evaluate(() => {
    window.__calls = [];
    const oa = window.agLidOpen;
    window.agLidOpen = function (l) { window.__calls.push(String(l)); return oa.call(this, l); };
  });
  await page.evaluate(() => { location.hash = '#/x'; });
  await page.waitForTimeout(300);
  await page.evaluate(() => { location.hash = '#/stay/0?agent=LW-A-DEMO&lid=cmx7mqqex0012prtj2i3kkuka'; });
  await page.waitForTimeout(1500);
  console.log('probe:', await page.evaluate(() => {
    const h = location.hash;
    const aq = h.split('?')[1] || '';
    const t = route.toString();
    return JSON.stringify({
      h, aq,
      m: aq.match(/lid=([A-Za-z0-9_-]{10,40})/),
      src: t.slice(t.indexOf('lidm=') - 40, t.indexOf('lidm=') + 160),
    });
  }));
  console.log('agLidOpen calls:', await page.evaluate(() => window.__calls));
  // instrument split + match, then run route() manually with the full hash
  await page.evaluate(() => {
    window.__splits = []; window.__matches = []; window.__calls.length = 0;
    const os = String.prototype.split, om = String.prototype.match;
    String.prototype.split = function (sep) {
      const r = os.call(this, sep);
      if (sep === '?' && String(this).indexOf('/stay/') === 0) window.__splits.push(String(this));
      return r;
    };
    String.prototype.match = function (re) {
      const r = om.call(this, re);
      if (re && re.source && String(re.source).indexOf('lid=') >= 0) window.__matches.push(JSON.stringify(String(this)) + ' -> ' + JSON.stringify(r));
      return r;
    };
  });
  await page.evaluate(() => { location.hash = '#/x'; });
  await page.waitForTimeout(400);
  await page.evaluate(() => { location.hash = '#/stay/0?agent=LW-A-DEMO&lid=cmx7mqqex0012prtj2i3kkuka'; });
  await page.waitForTimeout(1500);
  console.log('manual route:', await page.evaluate(() => JSON.stringify({ splits: window.__splits, matches: window.__matches, calls: window.__calls })));
  console.log('live call site:', await page.evaluate(() => {
    const blocks = [...document.querySelectorAll('script:not([src])')];
    const t = blocks.map(b => b.textContent).join('');
    const i = t.indexOf('agLidOpen(');
    return JSON.stringify({ blocks: blocks.length, srcLen: t.length, around: t.slice(i - 200, i + 40) });
  }));
  console.log('S after re-trigger:', await page.evaluate(() => S.length));
  console.log('D.i:', await page.evaluate(() => D.i));
  console.log('S:', await page.evaluate(() => S.length));
  await browser.close();
})();
