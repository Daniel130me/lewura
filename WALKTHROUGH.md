# Lewura — Full-Stack Walkthrough

The approved single-file prototype rebuilt as a real application:
`frontend/` (Next.js App Router) + `backend/` (Express 5 + Prisma) — two
independent projects with separate packages, sharing nothing.

- Database: **Neon Postgres** (pooled URL for runtime, direct URL for migrations)
- Object storage: **Cloudflare R2** (S3-compatible, presigned browser uploads)
- Prototype = source of truth: data, pricing engine, wizard steps, verification
  checklist, copy and design system are ported from it, not invented.

## 1. Run it

```bash
# terminal 1 — API (port 4000)
cd backend
npm install
npx prisma migrate deploy     # already applied to the Neon project
npm run db:seed               # 10 stays, 40 reviews, 7 providers, demo accounts
npm run dev

# terminal 2 — web (port 3000, proxies /api/* to :4000)
cd frontend
npm install
npm run dev
```

Sign up with any email (the simulated verification code appears in a purple
banner — no email provider is connected), or use the seeded accounts
`demo.guest@lewura.test` / `demo.host@lewura.test` (password `LewuraDemo123!`).

## 2. What is implemented

| Prototype flow | Full-stack implementation |
| --- | --- |
| Personalised home ("Hello {name} 👋") | Real session; greeting uses the account's first name |
| Stays / Services tabs | Stays grid from `GET /listings`; Services from `GET /providers` |
| Search (where, dates, guests incl. pets) | URL-driven `/search` + availability filter (PAID booking overlap) |
| Stay detail (gallery, host, amenities, rules, safety, reviews, escrow) | All served by the API; street address revealed only after a paid booking |
| Checkout (breakdown, policies, payment) | Backend-computed breakdown snapshot; card/bank methods; payment recorded |
| Booking successful | Confirmation page with booking code, payment reference, revealed address |
| Trips / Wishlist / Profile | Real tables; wishlist toggle; partial profile editing |
| Onboarding (4 steps, 18+ DOB, NIN) | Zod-validated; codes hashed with expiry + attempt cap; NIN hashed+peppered |
| Host dashboard | Aggregates via groupBy/aggregate (no row scans) |
| 11-step listing wizard | All 11 steps incl. R2 photo uploads, weekend premium, discounts, rules, safety |
| Verification console | Completeness checklist → ACTIVE with audit history trail |
| Services experience | Providers seeded from the prototype (PRV), schedule validation, request flow |

## 3. Verification (this build)

- `backend`: `npm run smoke` — **33/33 checks** (signup journey incl. wrong-code
  rejection and under-18 DOB, price engine amounts, pets rules, availability
  conflict, simulated payment, wishlist toggle, service booking, R2 presigned
  upload + content-type allow-list, wizard draft/submit/incomplete-422, host
  aggregates + demo-host booking view).
- `scripts/e2e_fullstack.js` (Playwright, UI-level) — **12/12 checks**: the
  whole journey through real pages, ending in the host wizard with five real
  R2 uploads and a live listing.
- `backend`: `npm run verify:r2` — R2 PUT → GET → DELETE round-trip OK on
  bucket `dtg`.
- Frontend: `next build` clean (14 routes), `tsc --noEmit` clean, desktop +
  390px mobile spot-checked via screenshots.

## 4. instruction.md self-check

Checked against every implementation decision during the build:

- **Readable / well-structured / commented where non-obvious** — folder-per-concern
  architecture; non-obvious logic carries a comment (availability overlap,
  code-attempt caps, photo presigning, weekend-night walk, reveal observer).
- **Easy to pick up, understand, maintain, extend** — both READMEs document
  setup, scripts, API surface and the simulated stubs; new steps can be added
  to the wizard via one STEPS entry + one case; new fee rules are one place
  (`lib/pricing.ts`).
- **Reduce queries for performance** — single round trips with `include` /
  relation filters instead of N+1; dashboard uses `groupBy`/`aggregate`;
  cover images presign one URL per row (local HMAC, no network); wishlist and
  listings COUNT in one transaction. Auth re-resolves the user once per
  request (indexed PK) so revocation is immediate.
- **Prioritize security** — bcrypt-12, httpOnly JWT cookie, zod validation on
  every input, helmet, scoped rate limits, hashed verification codes with
  expiry + attempts, NIN never stored raw (peppered hash + last 3),
  server-generated R2 keys, content-type allow-list, private-kind access
  checks, serializable availability transactions, generic login errors
  (no account enumeration beyond the flagged 409 on signup start).
- **Flag non-standard implementations** — every simulated stub is marked in
  code, in the UI, and listed in both READMEs: email delivery (`devCode` +
  console), NIMC check (format-only), payments (`SIMULATED_PAID`, no PSP),
  listing review (auto-approval), provider confirmation (no inbox), agent
  commission (stored, unused), refunds (policy text only). Two flagged
  divergences from the prototype: advertised discounts are actually applied at
  checkout (the prototype stored but never applied them), and the verification
  code is generated server-side rather than shown statically.
- **No patching — scrutinize the architecture first** — Express 4 → Express 5
  for async error forwarding; the auth limiter moved from router-level to
  per-endpoint after it throttled the whole API; partial profile PATCH
  introduced to prevent NIN clobbering; availability enforced inside a
  serializable transaction rather than checked-then-created.
- **Avoid over-engineering / magic values / hard-coded assumptions** — no
  queues, admins, refresh-token rotation or messaging (documented as roadmap);
  prototype-derived constants live in `validators/limits.ts` (backend) and
  `lib/constants.ts` (frontend); simplifications are documented where they
  exist (UTC calendar days, Fri/Sat weekend nights, Express trust proxy = 1).

## 5. Known limitations / roadmap

1. No payment provider, refunds or escrow account — booking amounts and the
   escrow explanation are the intended model, not live money movement.
2. No moderator/admin console — listing review is auto-approved after the
   completeness checklist.
3. No messaging/inbox (prototype's inbox was simulated) and no newsletter
   backend.
4. Seeded ratings/review counts are illustrative (the prototype's own sample
   numbers); guest review writing is not part of the prototype flows.
5. R2 presigned PUTs cannot enforce a size cap server-side — the frontend
   enforces `maxBytes` before upload; a production setup would verify with
   HeadObject.
