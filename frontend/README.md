# Lewura — web tier

Static host for the Lewura single-page client.

## What lives here

- `public/index.html` — **generated**. Built verbatim from the design
  prototype (`/upload/lewura.html`) by `/scripts/build-site.py`, which applies
  a small set of source patches that wire the client's persistence seams
  (auth, bookings, wishlist, listings, uploads) to the backend API. Do not
  edit by hand — edit the prototype or the build script, then rebuild.
- `public/adapter.js` — the hand-written API bridge (`LWAPI`, `LWsync`,
  `LWboot`). Fail-open: if the backend is unreachable the client falls back to
  its localStorage-only prototype behaviour. The UI never changes.
- `server.js` — zero-dependency Node static server + `/api/*` proxy to the
  Express backend (`http://127.0.0.1:4000`).

## Run

```bash
node server.js        # site on :3000, proxies /api to :4000
```

Rebuild the client after changing the prototype or patches:

```bash
npm run build:site    # python3 ../scripts/build-site.py
```

## Why not Next.js anymore?

The design prototype is itself a complete SPA (hash-routed, one HTML file).
Serving it verbatim guarantees pixel-perfect fidelity with the approved
design; the previous Next.js frontend deviated from it. The backend keeps the
real Neon Postgres database, authentication, and Cloudflare R2 uploads — the
adapter simply points the prototype at them.
