# Lewura Frontend

Next.js (App Router) + TypeScript + React 19. Renders the approved prototype
design byte-for-byte: the design-system CSS is extracted from the prototype,
and the logo / icon set are generated from the prototype's own SVG sources
(`scripts/extract_brand.py` in the repo root tooling).

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000 — expects the API on :4000
```

`API_URL` (`.env`, default `http://localhost:4000`) is used by a **rewrite
proxy**: the browser calls `/api/*` on the Next origin and Next forwards to the
Express API. This keeps the httpOnly session cookie same-origin (no CORS
setup) and hides the API origin from the client bundle.

## Structure

```
src/
  app/                    routes (App Router)
    page.tsx              home — hero, Stays/Services tabs, search, categories,
                          featured stays, services band, how-it-works
    search/               search results (URL params)
    stay/[id]/            stay detail: gallery + lightbox, host, amenities,
                          rules, safety, reviews, booking card (add-ons, pets)
    services/[id]/        services list + provider detail / request-to-book
    signup/               4-step onboarding (email → 4-digit code → password →
                          complete account) with the simulated-email banner
    login/ checkout/[code]/ confirmation/[code]/ trips/ wishlist/ profile/
    host/                 dashboard, 11-step listing wizard (host/new),
                          my listings, verification console
  components/             header, footer, search bar, stay card, wizard bits,
                          reveal (scroll animation ported from the prototype)
  lib/                    api client, session context, formatting, constants
```

## Notes

- **Money rule:** the checkout renders the booking's backend-computed
  breakdown; nothing is recalculated client-side (the stay-page total is
  explicitly labelled "indicative only").
- **Session:** `SessionProvider` hydrates from `GET /api/auth/me`; the header
  swaps Log in / Sign up for the account menu.
- **Reveal animation:** the prototype hid `.rv` elements until an
  IntersectionObserver added `.on` — `components/reveal.tsx` ports that
  behaviour for dynamically rendered React content.
- **Demo accounts** (seeded by the backend): `demo.guest@lewura.test` /
  `demo.host@lewura.test`, password `LewuraDemo123!`.

## Type checking / build

```bash
npm run typecheck
npm run build && npm start
```
