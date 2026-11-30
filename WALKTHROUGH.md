# Lewura — Full-Stack Walkthrough

The attached prototype (`upload/lewura.html`) **is** the site. The web tier
serves it verbatim — same markup, same CSS, same behaviour, same copy — and a
small adapter wires its persistence seams to the real backend. There is no
re-implementation of the UI, so it cannot drift from the design again.

```
upload/lewura.html ──build-site.py (20 source patches)──▶ frontend/public/index.html
frontend/public/adapter.js  ── LWAPI / LWsync / LWboot: fail-open API bridge
frontend/server.js          ── static host :3000 + /api proxy → :4000
backend/  Express 5 + Prisma ── Neon Postgres, auth, sync store, R2 uploads
```

## 1. Run it

```bash
# terminal 1 — API (port 4000)
cd backend && npm install && npm run dev

# terminal 2 — site (port 3000, proxies /api/* to :4000)
cd frontend && node server.js

# after changing the prototype or the patches — rebuild the client
cd frontend && npm run build:site
```

Demo accounts (password `LewuraDemo123!` for all):

| Account | Role |
| --- | --- |
| `demo.guest@lewura.test` | guest booking flows |
| `demo.host@lewura.test` | host workspace (has seed listings in the client data) |
| `demo.admin@lewura.test` | admin review console at `#/admin` |

Sign up journeys: **Log in** uses the auth modal against the real API
(password grant); **Sign up** goes through the 4-step onboarding
(email → 4-digit code shown in the prototype's banner → password → profile
with NIN) and creates the same real account.

## 2. What is real vs simulated

Wired to the backend (invisible to the UI — the prototype's labels stay):

- **Accounts & sessions** — `#/onboarding` and the login modal hit
  `/api/auth/onboard/*` and the Supabase-shaped `/api/auth/v1/*` surface the
  client already spoke (password grant, verify, refresh, `/rest/v1/profiles`).
  The session cookie also restores logins after localStorage wipes.
- **Bookings** — the client's booking documents sync to `/api/sync/bookings`
  (debounced push, merge-by-id pull). Each booking carries a stable listing
  reference (`_lsid`) so restores remap indices even when the merged listing
  count changes.
- **Wishlist** — synced as stable `{i, sid}` refs, remapped on pull.
- **Listings & the wizard** — created listings sync to
  `/api/sync/listings`; photos and the utility bill upload to **R2** and come
  back as stable `/api/files/<key>` URLs (302 → presigned GET).
- **Admin review console** — decisions persist via `/api/sync/decisions`
  (admin role enforced server-side; `demo.admin` has it). Resubmits and
  calendar block-dates persist too.
- **Host state across devices** — provider registration and bank details are
  restored from the server at boot (`/api/sync/provider-app`, `/api/sync/bank`).

Simulated by design (exactly as the prototype labels them): payment capture,
escrow, payout ledger/withdrawals, review writing, email/SMS delivery (codes
are shown in the UI), provider acceptance of service bookings.

## 3. Verification (this build)

- `scripts/e2e-api-test.py` — **27/27**: onboarding journey, password grant,
  refresh, profiles, bad-password path, listing create with R2 photo upload +
  `/api/files` redirect, bookings/wishlist/bank round-trips, provider app,
  demand capture, admin approve + non-admin 403, resubmit, blocks, auth gates.
- `scripts/browser-e2e.js` (Playwright, real client) — **27/27**, zero
  uncaught page errors and zero unexpected API errors: signup onboarding →
  become host → full 11-step wizard (bill + 5 photos to R2) → **localStorage
  wipe** → cookie session + host status + listing restored from the server →
  booking with simulated payment → admin approval → host sees Verified + Live.

## 4. Known limitations

Same as the prototype's own labels plus: no email/SMS provider (codes render
in the UI), no payment/escrow/payout rails, no review writing, wizard drafts
("Save & Skip") stay browser-local by design.
