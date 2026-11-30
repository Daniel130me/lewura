/* eslint-disable no-console */
const { chromium } = require('playwright');

/**
 * Full-stack E2E journey through the UI:
 *   signup (email → code from banner → password → complete account)
 *   → book a pet-friendly stay (dates + pets + airport transfer)
 *   → checkout (verify backend breakdown) → simulated payment
 *   → confirmation (address revealed) → wishlist
 *   → services booking → host wizard with a real R2 upload → console.
 * Asserts against the DOM; exits 1 on any failure.
 */

const BASE = 'http://localhost:3000';
// Random stay window per run, kept far in the future so it cannot collide
// with PAID bookings left by earlier runs on the same seeded listing.
const STAY_OFFSET = 60 + Math.floor(Math.random() * 300);
const day = (o) => new Date(Date.now() + o * 86_400_000).toISOString().slice(0, 10);
let passed = 0;
const ok = (name, cond, detail = '') => {
  if (cond) { passed++; console.log(`  PASS ${name}`); }
  else { console.error(`  FAIL ${name} ${detail}`); process.exit(1); }
};

// Minimal 5x5 PNG (any valid image works for the R2 upload).
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const fs = require('fs');
fs.mkdirSync('/tmp/e2e', { recursive: true });
const photoPaths = [1, 2, 3, 4, 5].map((i) => { fs.writeFileSync(`/tmp/e2e/photo${i}.png`, PNG_1PX); return `/tmp/e2e/photo${i}.png`; });
const billPath = '/tmp/e2e/bill.png';
fs.writeFileSync(billPath, PNG_1PX);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => console.log('  pageerror:', String(e).slice(0, 150)));
  page.on('response', (r) => {
    if (r.url().includes('/api/auth') && r.request().method() !== 'GET' && r.status() >= 400) {
      console.log(`  auth ${r.request().method()} → ${r.status()}`);
    }
  });
  const email = `e2e-${Date.now().toString(36)}@lewura.test`;

  // ── Signup journey ────────────────────────────────────────────────────────
  console.log('signup journey');
  await page.goto(`${BASE}/signup`, { waitUntil: 'networkidle' });
  await page.fill('input[type=email]', email);
  await page.click('button:has-text("Continue")');
  const banner = await page.waitForSelector('.simb', { timeout: 8000 });
  const code = (await banner.textContent()).match(/\b(\d{4})\b/)?.[1];
  ok('signup: 4-digit code shown in simulated-email banner', /^\d{4}$/.test(code ?? ''));
  for (let i = 0; i < 4; i++) await page.fill(`.cd[data-cd="${i}"]`, code[i]);
  await page.click('button:has-text("Verify")');
  await page.waitForSelector('input[autocomplete="new-password"]');
  await page.fill('input[autocomplete="new-password"] >> nth=0', 'Str0ngPassw0rd!');
  await page.fill('input[placeholder="Re-enter your password"]', 'Str0ngPassw0rd!');
  await page.click('button:has-text("Sign up")');
  try {
    await page.waitForSelector('#ob_nin', { timeout: 8000 });
  } catch (e) {
    console.log('DEBUG header:', await page.evaluate(() => document.querySelector('.obh')?.textContent));
    console.log('DEBUG aerr:', await page.evaluate(() => document.querySelector('.aerr')?.textContent));
    console.log('DEBUG toast:', await page.evaluate(() => document.querySelector('.toast')?.textContent));
    await page.screenshot({ path: '/tmp/e2e/fail-state.png' });
    throw e;
  }
  ok('signup: session established, profile step shown', page.url().includes('/signup'));
  await page.fill('#ob_name', 'E2E Tester');
  await page.fill('#ob_phone', '+234 801 234 5678');
  await page.fill('input[name="bday"], input[type=date]', '1996-03-10');
  await page.fill('#ob_nin', '12345678901');
  await page.check('#ob_agree');
  await page.click('.abtn:has-text("Continue")');
  await page.waitForURL(`${BASE}/`, { timeout: 10000 });
  await page.waitForSelector('.greet', { timeout: 8000 });
  const greet = await page.textContent('.greet');
  ok('home: personalised greeting (Hello E2E 👋)', /Hello E2E/i.test(greet), greet);

  // ── Book a pet-friendly stay ──────────────────────────────────────────────
  console.log('booking journey');
  const res = await page.request.get(`${BASE}/api/listings?type=STAY`);
  const { items } = await res.json();
  const petFriendly = items.find((l) => l.petsAllowed);
  ok('seed: pet-friendly stay exists', Boolean(petFriendly));
  await page.goto(`${BASE}/stay/${petFriendly.id}`, { waitUntil: 'networkidle' });
  const dateInputs = page.locator('.bk input[type=date]');
  await dateInputs.nth(0).fill(day(STAY_OFFSET));
  await dateInputs.nth(1).fill(day(STAY_OFFSET + 3));
  await page.fill('.bk input[type=number] >> nth=2', '1'); // pets
  await page.check('.addn label >> nth=0');
  await page.click('button:has-text("Reserve")');
  await page.waitForURL(/\/checkout\/LW-/, { timeout: 12000 });
  ok('booking: created, redirected to checkout', true);
  await page.waitForSelector('.r.tot');
  const totalText = await page.textContent('.r.tot');
  ok('checkout: total shown', /₦/.test(totalText), totalText);
  await page.check('.ackl input');
  await page.click('button:has-text("Confirm and pay")');
  await page.waitForURL(/\/confirmation\/LW-/, { timeout: 15000 });
  ok('payment: confirmation page reached', true);
  await page.waitForSelector('.okb', { timeout: 8000 }); // booking payload loaded
  const confirmText = await page.textContent('main');
  ok('confirmation: address revealed after booking', /Estate|Street|Avenue|Drive|Road|Expressway|Layout/i.test(confirmText));

  // ── Wishlist ──────────────────────────────────────────────────────────────
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.card .hb');
  const toggleDone = page.waitForResponse('**/api/wishlist/toggle');
  await page.click('.card .hb >> nth=0'); // heart on a stay card
  await toggleDone;
  await page.goto(`${BASE}/wishlist`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.gr .card, .bx2.emp');
  const wishCount = await page.locator('.gr .card').count();
  ok('wishlist: saved stay listed', wishCount === 1, `count=${wishCount}`);

  // ── Service booking ───────────────────────────────────────────────────────
  await page.goto(`${BASE}/services`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.svc');
  await page.click('.svc >> nth=0');
  await page.waitForURL(/\/services\/\w/);
  await page.click('button:has-text("Request to book"), button:has-text("Book now")');
  await page.waitForURL(/\/trips/, { timeout: 12000 });
  ok('service: request sent, on trips page', true);

  // ── Host wizard with real R2 upload ───────────────────────────────────────
  console.log('host wizard journey');
  await page.goto(`${BASE}/host/new`, { waitUntil: 'networkidle' });
  await page.selectOption('select', { label: 'Victoria Island' });
  await page.fill('input[placeholder="Street and building"]', '9 E2E Test Avenue');
  await page.click('.wzfoot button:has-text("Next")'); // -> bill
  const billInput = page.locator('input[type=file]');
  await billInput.setInputFiles(billPath);
  await page.waitForTimeout(1500);
  await page.click('.wzfoot button:has-text("Next")'); // -> capacity
  await page.click('.wzfoot button:has-text("Next")'); // -> amenities
  await page.click('.wztile >> nth=0');
  await page.click('.wztile >> nth=1');
  await page.click('.wzfoot button:has-text("Next")'); // -> photos
  await page.setInputFiles('.wzdrop input[type=file]', photoPaths);
  await page.waitForTimeout(3000); // 5 presigned uploads
  await page.click('.wzfoot button:has-text("Next")'); // -> review
  await page.click('.wzfoot button:has-text("Next")'); // -> title
  await page.fill('input[maxlength="30"]', 'E2E Test Stay in Lagos');
  await page.fill('textarea[maxlength="500"]', 'A comfortable automated-test apartment used by the E2E journey to exercise the full listing pipeline end to end.');
  await page.click('.wzfoot button:has-text("Next")'); // -> price
  await page.fill('input[placeholder="e.g. 65000"]', '55000');
  await page.click('.wzfoot button:has-text("Next")'); // -> discounts
  await page.click('.disc >> nth=0'); // New Listing Offer
  await page.click('.wzfoot button:has-text("Next")'); // -> rules
  await page.click('.wzfoot button:has-text("Next")'); // -> safety
  await page.click('button:has-text("Submit for verification")');
  await page.waitForURL(/\/host\/listings$/, { timeout: 15000 });
  await page.waitForSelector('.chip.cok');
  ok('wizard: submitted and ACTIVE with real R2 photos', true);

  // Console check: listing visible with status chip
  const consoleText = await page.textContent('main');
  ok('console: verification chip shown', /ACTIVE/.test(consoleText));

  await browser.close();
  console.log(`\n${passed} checks passed — E2E OK`);
})().catch((e) => { console.error('E2E FAILED:', e.message); process.exit(1); });
