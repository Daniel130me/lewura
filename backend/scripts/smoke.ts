/* eslint-disable no-console */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';

/**
 * End-to-end API smoke test. Boots the API server, then walks the real
 * journeys: signup (email → code → password → profile), browse, book, pay,
 * wishlist, provider booking, upload to R2, host wizard → submit.
 * Exits non-zero on the first failed assertion.
 *
 * Run with: npm run smoke   (add to package.json scripts)
 */

const PORT = 4100; // smoke port (independent of the dev server)
// SMOKE_BASE: run against an already-running API (e.g. the dev server on
// :4000) instead of spawning a dedicated one — useful in sandboxes where
// the spawned process tree gets reaped mid-run.
const BASE = process.env.SMOKE_BASE ?? `http://localhost:${PORT}`;
let passed = 0;

function ok(name: string, condition: unknown, detail = ''): void {
  if (condition) {
    passed++;
    console.log(`  PASS ${name}`);
  } else {
    console.error(`  FAIL ${name} ${detail}`);
    cleanup(1);
  }
}

let server: ReturnType<typeof spawn> | null = null;

async function cleanup(code: number): Promise<never> {
  if (server?.pid) {
    // Kill the whole process group (npx → tsx → node) — killing only the
    // wrapper leaves the actual server holding the port.
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      server.kill('SIGTERM');
    }
  }
  await new Promise((r) => setTimeout(r, 500));
  console.log(`\n${passed} checks passed${code === 0 ? ' — smoke OK' : ''}`);
  process.exit(code);
}

async function startServer(): Promise<void> {
  // Server output goes to a file: a silent child death shows up in the log
  // instead of disappearing with an unobservable pipe.
  const serverLog = fs.createWriteStream('/tmp/smoke-server.log', { flags: 'w' });
  server = spawn('npx', ['tsx', 'src/server.ts'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true, // own process group, so cleanup can kill the tree
  });
  server.stdout!.pipe(serverLog);
  server.stderr!.pipe(serverLog);
  server.on('exit', (code, signal) => {
    console.error(`smoke server exited (code=${code} signal=${signal}) — see /tmp/smoke-server.log`);
  });

  // Wait for readiness.
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  console.error('server did not start');
  await cleanup(1);
}

// Minimal cookie jar for the session cookie.
let cookie = '';
async function api(method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> {
  // Dev servers occasionally drop a keep-alive socket mid-run — retry once
  // on a network-level failure so the smoke measures the API, not the pool.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${BASE}${path}`, {
        method,
        headers: {
          'content-type': 'application/json',
          ...(cookie ? { cookie } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) cookie = setCookie.split(';')[0]!;
      let json: any = null;
      try {
        json = await res.json();
      } catch {
        /* empty body */
      }
      return { status: res.status, json };
    } catch (err) {
      if (attempt === 1) throw err;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  throw new Error('unreachable');
}

const day = (offset: number): string => {
  const d = new Date(Date.now() + offset * 86_400_000);
  return d.toISOString().slice(0, 10);
};

// Random date window per run so repeated runs never collide with leftover
// PAID bookings from a previous run on the same seeded listings.
const BASE_OFFSET = 10 + crypto.randomInt(0, 40);

async function main(): Promise<void> {
  if (!process.env.SMOKE_BASE) {
    await startServer();
  } else {
    // Verify the target is alive before starting the checks.
    const res = await fetch(`${BASE}/api/health`).catch(() => null);
    if (!res?.ok) {
      console.error(`No API at ${BASE} — start it first (npm run dev)`);
      await cleanup(1);
    }
  }
  console.log('Smoke test against', BASE);

  // ── Public browse ────────────────────────────────────────────────────────
  const health = await api('GET', '/api/health');
  ok('health', health.status === 200 && health.json?.ok === true);

  const stays = await api('GET', '/api/listings?type=STAY');
  // Shared dev DB: previous E2E runs leave extra ACTIVE listings behind.
  ok('listings: seeded stays present', (stays.json?.total ?? 0) >= 10, `got ${stays.json?.total}`);
  ok('listings: covers resolve', typeof stays.json?.items?.[0]?.cover === 'string' && stays.json.items[0].cover.length > 20);

  const filtered = await api('GET', '/api/listings?type=STAY&city=Lekki&guests=6&sort=price_asc');
  ok('listings: city+guest filter', filtered.json?.items?.every((l: { city: string; maxGuests: number }) => l.city === 'Lekki' && l.maxGuests >= 6) === true);

  const providers = await api('GET', '/api/providers?cat=0');
  ok('providers: airport transfers', providers.json?.items?.length === 2);

  const listingId = stays.json.items[0].id as string;
  const detail = await api('GET', `/api/listings/${listingId}`);
  ok('listing detail', detail.status === 200 && detail.json?.photos?.length === 12);
  ok('address hidden pre-booking', detail.json?.listing?.areaAddress === null);

  // ── Signup journey ───────────────────────────────────────────────────────
  const email = `smoke-${crypto.randomUUID().slice(0, 8)}@lewura.test`;
  const start = await api('POST', '/api/auth/email', { email });
  ok('signup: code issued', start.status === 200 && start.json?.next === 'verify');
  const devCode = start.json?.devCode as string;
  ok('signup: devCode present (non-prod)', typeof devCode === 'string' && /^\d{4}$/.test(devCode));

  const badVerify = await api('POST', '/api/auth/verify', { email, code: '000000' });
  ok('verify: wrong code rejected', badVerify.status === 400);

  const verify = await api('POST', '/api/auth/verify', { email, code: devCode });
  ok('verify: accepted', verify.status === 200);

  const pw = await api('POST', '/api/auth/password', { email, password: 'Str0ngPassw0rd!' });
  ok('password: session established', pw.status === 201 && pw.json?.user?.email === email);

  const me = await api('PATCH', '/api/auth/me', {
    firstName: 'Smoke', lastName: 'Tester', country: 'Nigeria',
    phone: '+234 801 234 5678', dob: '1996-03-10', nin: '12345678901',
  });
  ok('profile: completed + NIN verified (simulated)', me.json?.user?.ninVerified === true && me.json?.user?.ninLast3 === '901');

  // 18+ rule: a minor DOB must be rejected by validation.
  const minor = await api('PATCH', '/api/auth/me', {
    firstName: 'Smoke', lastName: 'Tester', country: 'Nigeria',
    phone: '+234 801 234 5678', dob: '2015-01-01', nin: '12345678901',
  });
  ok('profile: under-18 DOB rejected', minor.status === 400);

  // ── Booking + payment ────────────────────────────────────────────────────
  // Book a pet-friendly stay with pets (listing 0 is not pet-friendly).
  const petFriendly = stays.json.items.find(
    (l: { petsAllowed: boolean }) => l.petsAllowed,
  ) as { id: string; pricePerNight: number };

  const petsRejected = await api('POST', '/api/bookings', {
    listingId: stays.json.items[0].id, checkIn: day(BASE_OFFSET), checkOut: day(BASE_OFFSET + 1), adults: 2, pets: 1,
  });  ok('booking: pets rejected on non-pet stay', petsRejected.status === 422 && petsRejected.json?.error === 'PETS_NOT_ALLOWED');

  // Shared dev DB: another run's PAID booking may cover our window — shift a
  // week and retry a few times instead of failing on leftovers.
  let createBooking: Awaited<ReturnType<typeof api>> | null = null;
  let usedOffset = BASE_OFFSET;
  for (let attempt = 0; attempt < 4; attempt++) {
    usedOffset = BASE_OFFSET + attempt * 7;
    createBooking = await api('POST', '/api/bookings', {
      listingId: petFriendly.id, checkIn: day(usedOffset), checkOut: day(usedOffset + 3), adults: 2, children: 1, pets: 1, addOnIds: ['airport-transfer'],
    });
    if (createBooking.status !== 409) break;
  }
  ok('booking: created', createBooking!.status === 201 && /^LW-/.test(createBooking!.json?.code ?? ''), `status=${createBooking!.status} body=${JSON.stringify(createBooking!.json).slice(0, 300)}`);
  ok('booking: pets accepted on pet-friendly stay', createBooking!.json?.booking?.pets === 1);
  const breakdown = createBooking!.json?.booking?.breakdown;
  // 3 nights × the listing's nightly rate + ₦25,000 airport transfer — all
  // amounts are backend-computed; the test only knows the inputs. No fees:
  // total = subtotal - discount + add-ons (+ refundable caution fee).
  const pf = petFriendly as { pricePerNight: number; cautionFee?: number; discount?: string };
  const expectedSubtotal = 3 * pf.pricePerNight;
  const expectedDiscount = pf.discount === 'NEW_LISTING' ? Math.round(expectedSubtotal * 0.2) : 0;
  ok('booking: price engine (subtotal + transfer)', breakdown?.subtotal === expectedSubtotal && breakdown?.addOnsSubtotal === 25_000);
  ok('booking: no cleaning or service fees', breakdown?.cleaningFee === undefined && breakdown?.guestServiceFee === undefined && breakdown?.addOnServiceFee === undefined);
  ok('booking: total is stay + add-ons', breakdown?.total === expectedSubtotal - expectedDiscount + 25_000 + (pf.cautionFee ?? 0), `total=${breakdown?.total}`);
  const code = createBooking!.json.code as string;

  const pay = await api('POST', `/api/bookings/${code}/pay`, { method: 'CARD' });
  ok('payment: simulated success', pay.json?.payment?.status === 'SIMULATED_PAID' && pay.json?.booking?.status === 'PAID');

  const detailAfter = await api('GET', `/api/listings/${petFriendly.id}`);
  ok('address revealed after booking', typeof detailAfter.json?.listing?.areaAddress === 'string');

  const doubleBook = await api('POST', '/api/bookings', {
    listingId: petFriendly.id, checkIn: day(usedOffset + 1), checkOut: day(usedOffset + 2), adults: 2,
  });
  ok('availability: overlap rejected', doubleBook.status === 409);

  const mine = await api('GET', '/api/bookings/mine');
  ok('trips: booking listed', mine.json?.items?.some((b: { code: string }) => b.code === code));

  // ── Wishlist ─────────────────────────────────────────────────────────────
  const toggle1 = await api('POST', '/api/wishlist/toggle', { listingId });
  const toggle2 = await api('POST', '/api/wishlist/toggle', { listingId });
  ok('wishlist: toggle saves+unsaves', toggle1.json?.saved === true && toggle2.json?.saved === false);

  // ── Service booking ──────────────────────────────────────────────────────
  const allProviders = await api('GET', '/api/providers');
  const chef = allProviders.json.items.find((p: { unit: string }) => p.unit === 'meal');
  const svcBook = await api('POST', '/api/bookings', {
    providerId: chef.id, date: day(10), time: '18:30',
  });
  ok('service booking: created (request)', svcBook.status === 201 && svcBook.json?.booking?.status === 'REQUESTED');

  // ── Upload to R2 via presigned PUT ───────────────────────────────────────
  const presign = await api('POST', '/api/uploads/presign', { kind: 'LISTING_PHOTO', contentType: 'image/png' });
  ok('presign: issued', presign.status === 200 && presign.json?.uploadUrl?.includes('r2.cloudflarestorage.com'));
  // 1×1 transparent PNG
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const put = await fetch(presign.json.uploadUrl, { method: 'PUT', body: png, headers: { 'content-type': 'image/png' } });
  ok('R2: browser-style upload works', put.status === 200, `status ${put.status}`);
  const rejectType = await api('POST', '/api/uploads/presign', { kind: 'LISTING_PHOTO', contentType: 'application/zip' });
  ok('presign: content-type allow-list', rejectType.status === 415);

  // ── Host wizard → submit ─────────────────────────────────────────────────
  const wizard = {
    city: 'Lekki', address: '1 Smoke Test Street', propertyType: 'Apartment',
    title: 'Smoke Test Stay', description: 'A'.repeat(45),
    bedrooms: 2, beds: 2, bathrooms: 1, maxGuests: 4, bedroomLock: false,
    amenities: ['Wi-Fi', 'TV'], petsAllowed: true, smokingAllowed: false,
    partiesAllowed: false, kidsAllowed: true, safetyCamera: false, safetyWeapons: false, safetyNoise: false,
    photos: [{ key: presign.json.key }, ...Array.from({ length: 4 }, () => ({ key: presign.json.key }))],
    pricePerNight: 55_000, cautionFee: 0, weekendPrice: null, agentCommissionPct: 0, discount: 'NONE',
    utilityBill: { type: 'NEPA/EKEDC Bill', key: presign.json.key, fileName: 'bill.png' },
  };
  const created = await api('POST', '/api/host/listings', wizard);
  ok('wizard: draft saved', created.status === 201 && created.json?.listing?.status === 'DRAFT');

  const submit = await api('POST', `/api/host/listings/${created.json.listing.id}/submit`);
  ok('wizard: submitted → ACTIVE (simulated review)', submit.json?.listing?.status === 'ACTIVE');

  const incomplete = { ...wizard, photos: wizard.photos.slice(0, 2) }; // 2 photos < minimum 5
  const draft2 = await api('POST', '/api/host/listings', incomplete);
  const badSubmit = await api('POST', `/api/host/listings/${draft2.json.listing.id}/submit`);
  ok('wizard: incomplete submit → 422 with missing list', badSubmit.status === 422 && Array.isArray(badSubmit.json?.details));

  const overview = await api('GET', '/api/host/overview');
  ok('host overview: aggregates', overview.json?.listings?.active === 1 && overview.json?.paidBookings === 0,
    `body=${JSON.stringify(overview.json).slice(0, 200)}`);

  // The paid booking from earlier sits on a SEEDED listing — its host is the
  // demo host, so switch sessions and check the host-side view.
  await api('POST', '/api/auth/logout');
  await api('POST', '/api/auth/login', { email: 'demo.host@lewura.test', password: 'LewuraDemo123!' });
  const hostBookings = await api('GET', '/api/host/bookings');
  ok('host bookings: guest booking visible to host', hostBookings.json?.items?.some((b: { code: string }) => b.code === code));

  await cleanup(0);
}

main().catch(async (err) => {
  console.error('Smoke test crashed:', err);
  await cleanup(1);
});
