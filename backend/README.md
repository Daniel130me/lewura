# Lewura API

Express 5 + TypeScript backend for the Lewura prototype: Neon Postgres (Prisma)
and Cloudflare R2 (S3-compatible) object storage.

## Quick start

```bash
npm install
cp .env.example .env          # fill in the real values (Neon + R2 + secrets)
npx prisma migrate deploy     # apply migrations (uses DATABASE_DIRECT_URL)
npm run db:seed               # demo stays, reviews, providers, demo accounts
npm run dev                   # http://localhost:4000
```

| Script | What it does |
| --- | --- |
| `npm run dev` | tsx watch — dev server on `PORT` (default 4000) |
| `npm run build` / `npm start` | tsc build → production server |
| `npm run db:migrate` / `db:deploy` | Prisma migrations (dev / deploy) |
| `npm run db:seed` | Seed 10 stays, reviews, 7 service providers, demo accounts |
| `npm run verify:r2` | R2 round-trip check (PUT → GET → DELETE) |
| `npm run smoke` | 33-check end-to-end API suite (see below) |

Demo accounts (seeded): `demo.host@lewura.test` / `demo.guest@lewura.test`,
password `LewuraDemo123!`.

## Running the smoke suite

The suite spawns its own API on port **4100** by default:

```bash
npm run smoke
```

In environments where spawned process trees are reaped (CI sandboxes), point it
at a running server instead:

```bash
SMOKE_BASE=http://localhost:4000 npm run smoke
```

It walks signup → booking → payment → availability conflicts → wishlist →
service booking → a real R2 presigned upload → the host wizard checklist.

## Architecture

```
src/
  config/env.ts        zod-validated environment (fails fast at boot)
  lib/                 prisma, auth (JWT/bcrypt/codes), pricing engine, R2, NIN, photos
  middleware/          auth (cookie session), central error handler
  routes/              auth, listings, providers, bookings, host, uploads, wishlist, health
  validators/          zod schemas + shared domain constants (limits.ts)
prisma/                schema, migrations (applied to Neon), seed
scripts/               verify-r2, smoke, inspect-db
```

**Money rule:** prices are computed server-side only (`src/lib/pricing.ts`, a
1:1 port of the prototype checkout: rate × nights + ₦10,000 cleaning + 5%
guest service fee + add-ons + 5% add-on fee + refundable caution fee, with the
listing's advertised discount applied). The frontend renders the API's
breakdown — it never calculates totals.

**Availability rule:** stay bookings are created inside a Serializable
transaction that counts overlapping PAID bookings, so two guests cannot pay for
the same nights.

## Security

- Passwords: bcrypt (cost 12). Sessions: HS256 JWT in an httpOnly, SameSite=Lax
  cookie (`secure` in production), 7-day expiry; every request re-resolves the
  user from the DB so deleted accounts stop working immediately.
- Email verification codes: 4-digit (prototype parity), stored as peppered
  SHA-256 hashes with 10-minute expiry, max 5 attempts, one active code at a
  time.
- NIN: raw number never stored — peppered hash + last 3 digits only.
- Uploads: presigned PUT (10 min), server-generated UUID keys, content-type
  allow-list, every object registered in `StoredObject`; private kinds
  (utility bill, ID doc) are only viewable by the uploader.
- helmet, CORS restricted to `FRONTEND_ORIGIN`, rate limits: global 300/15min,
  credential endpoints 100/15min (tune down for production).

## Simulated implementations (flagged)

These are honest prototype-parity stubs, marked in code and in API responses:

1. **Email delivery** — no provider connected. Verification codes are logged
   to the server console and returned as `devCode` outside production.
2. **NIN verification** — format check only; marked verified immediately
   ("verified against NIMC" in the UI is simulated).
3. **Payments** — always succeed and are recorded as `SIMULATED_PAID`; no PSP
   is connected, no refunds engine.
4. **Listing review** — submit runs a completeness checklist and auto-approves
   (PENDING → ACTIVE) with a history entry marked `system (simulated review)`.
5. **Service provider confirmation** — `autoConfirm` providers confirm
   instantly; otherwise bookings stay REQUESTED (no provider inbox yet).
6. **Agent commission** — stored on the listing but unused (no payout engine).

## API surface (all under `/api`)

| Method + path | Auth | Purpose |
| --- | --- | --- |
| `POST /auth/email` | – | Start signup, issue code (returns `devCode` in dev) |
| `POST /auth/verify` | – | Confirm 4-digit code |
| `POST /auth/password` | – | Set password → session cookie |
| `POST /auth/login` / `logout` | – / – | Session in/out |
| `GET /auth/me` · `PATCH /auth/me` | ✓ | Profile (partial update; NIN only when re-submitted) |
| `GET /listings` | – | Browse stays (city, guests, price, dates, sort, featured) |
| `GET /listings/:id` | opt | Detail + reviews + booked ranges; address only with a paid booking |
| `GET /providers` | – | Services with category/area/date/time/price filters |
| `POST /bookings` | ✓ | Create stay booking (serializable availability check) or service request |
| `GET /bookings/mine` · `GET /bookings/:code` | ✓ | Trips / single booking (guest or host) |
| `POST /bookings/:code/pay` | ✓ | Simulated payment → PAID |
| `POST /bookings/:code/cancel` | ✓ | Cancel (no refund engine yet) |
| `GET /host/overview` · `/host/listings` · `/host/listings/:id` | ✓ | Dashboard aggregates, listings, verification console |
| `POST /host/listings` · `PATCH /host/listings/:id` | ✓ | Wizard save (draft) |
| `POST /host/listings/:id/submit` | ✓ | Completeness checklist → ACTIVE (simulated review) |
| `GET /host/bookings` | ✓ | Bookings on my listings |
| `POST /uploads/presign` · `GET /uploads/:key/view` | ✓ | R2 presigned PUT / read redirect |
| `GET /wishlist` · `POST /wishlist/toggle` | ✓ | Saved stays |
| `GET /health` | – | Liveness + DB ping |
