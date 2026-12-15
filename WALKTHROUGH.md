# Lewura frontend migration walkthrough

Lewura now uses a Next.js App Router frontend written in strict TypeScript and
styled with Tailwind CSS. The Express, Prisma, Neon, R2, authentication, and
payment backend in `backend/` remains unchanged.

The generated `frontend/public/index.html`, `adapter.js`, and custom static
`server.js` were removed. There is no localStorage fallback and no second data
model in the browser. The frontend calls the backend's existing REST contracts.

The approved static frontend remains the visual source of truth. The migration
preserves its Plus Jakarta Sans typography, purple and gold palette, hero,
search tabs, category rail, listing cards, authentication screens, stay detail
layout, host workspace, and responsive composition. This is a technology
migration, not a product redesign.

## 1. Architecture

```text
Browser
  └─ Next.js App Router (:3000)
       ├─ Server Components: public/SEO pages
       ├─ Client Components: forms and account interactions only
       ├─ Tailwind CSS v4 utilities
       └─ /api/* same-origin rewrite
            └─ Express API (:4000)
                 ├─ Prisma + Neon Postgres
                 ├─ Cloudflare R2 / local upload fallback
                 └─ httpOnly cookie authentication
```

Important boundaries:

- `frontend/src/app` owns routes, layouts, metadata, sitemap, and robots rules.
- `frontend/src/components` owns reusable UI and isolated interactive features.
- `frontend/src/lib/api.ts` is the only public server-side API transport.
- `frontend/src/lib/browser-api.ts` is the only browser API transport.
- `frontend/src/lib/types.ts` contains frontend representations of API responses.
- `frontend/src/lib/site.ts` is the single source for public brand/site values.
- `frontend/next.config.ts` owns the API rewrite and response security headers.

## 2. Run locally

```powershell
# Terminal 1 — API
cd backend
npm install
npm run dev

# Terminal 2 — Next.js frontend
cd frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`.

Production validation and startup:

```powershell
cd frontend
npm run typecheck
npm run build
npm start
```

## 3. Routes

Public, indexable routes:

- `/` — server-rendered landing page with featured stays and services.
- `/stays` — filterable, server-rendered listing results.
- `/stays/[id]` — dynamic listing metadata, structured data, gallery, rules,
  amenities, reviews, wishlist action, and reservation form.
- `/services` — provider discovery and service booking requests.
- `/about`, `/terms`, `/privacy` — supporting information and legal drafts.

Private or transactional routes (`noindex`):

- `/login`, `/signup` — cookie-based login and email verification signup.
- `/checkout` — authenticated booking summary and payment hand-off.
- `/trips` — guest booking and service request history.
- `/payment-return` — verified Flutterwave return handling and trip update.
- `/wishlist` — saved active listings.
- `/inbox` — paid-booking guest and host conversations.
- `/profile` — account details and logout.
- `/host` — host metrics and property list.
- `/host/new` — typed property creation with R2 presigned uploads.
- `/agent` — activation, referral links, promotion catalogue, and stats.
- `/admin` — platform commission and agent account controls.

## 4. SEO implementation

- Root and page-level Metadata API configuration.
- Dynamic title, description, canonical URL, and social image for each stay.
- `LodgingBusiness` JSON-LD on stay pages and `Organization` JSON-LD globally.
- Dynamic `sitemap.xml` containing active listing URLs.
- `robots.txt` allows public discovery pages and blocks account/API routes.
- Semantic headings, landmarks, link-based navigation, descriptive image alt text,
  a skip link, and server-rendered public content.
- A branded 404 plus loading and recoverable error states.

Set `NEXT_PUBLIC_SITE_URL` to the production HTTPS origin before deployment so
canonical URLs, robots, sitemap, and structured data use the correct domain.

## 5. Security and performance

- Authentication stays in the backend's httpOnly cookie; no token is persisted
  in localStorage.
- The frontend uses a same-origin API rewrite, avoiding browser-visible backend
  configuration and preserving cookie behavior.
- Response headers disable MIME sniffing, restrict referrer leakage, and deny
  unused camera, microphone, and geolocation permissions.
- Redirect destinations after login are accepted only when they begin with a
  single-site path.
- Uploads use backend-generated presigned URLs. The browser validates MIME type
  and the server-provided file-size ceiling before upload.
- Public API reads use a 60-second Next.js revalidation window. Shared server
  transport prevents components from duplicating fetch/query implementations.
- Public pages default to Server Components. Only nine focused interactive
  files opt into client rendering.
- Tailwind generates static CSS at build time; there are no runtime styling
  libraries, inline style attributes, or CSS modules.
- The server-only `/internal/chat/*` compatibility route reads the httpOnly session
  and forwards it as the bearer credential expected by the legacy chat router;
  the token never reaches client JavaScript.

## 6. Verification performed

```text
npm install       PASS — 0 dependency vulnerabilities
npm run typecheck PASS — strict TypeScript, no errors
npm run build     PASS — optimized Next.js 16.5.1 production build
runtime smoke     PASS — /, /robots.txt, and /sitemap.xml return HTTP 200
SEO smoke         PASS — initial HTML contains the primary heading/description
robots smoke      PASS — private /host route is disallowed
sitemap smoke     PASS — stay discovery URLs are present
style audit       PASS — no style=, <style>, .style.*, or CSS modules
legacy audit      PASS — no application HTML or JavaScript files remain
visual desktop    PASS — compared at 1024 × 625 with the approved references
visual mobile     PASS — compared at 390 × 844 with the approved references
```

## 7. AGENTS.md implementation check

- **Readable / easy for beginners:** Routes follow Next.js conventions; API
  calls, types, reusable UI, and interactive features have separate folders.
- **Visual parity:** Shared design tokens live in Tailwind's theme, while the
  approved screens are expressed as semantic React components. There is no
  embedded legacy page, iframe, or duplicate runtime styling system.
- **Well-structured / extendable:** Shared transports and response types keep a
  new page from reimplementing fetch/error behavior. Features can be extended
  without editing a monolithic entrypoint.
- **Comments where logic is non-obvious:** Server caching, dynamic backend image
  handling, upload security, and API boundaries have focused comments. Obvious
  JSX is left self-explanatory.
- **Query/performance optimisation:** The frontend makes one endpoint request
  per page concern, fetches independent homepage data in parallel, caches public
  server reads, and relies on the backend's existing aggregate/select queries.
- **Security prioritised:** Cookies remain httpOnly, private routes are noindex,
  redirects are constrained, uploads are validated, and security headers are
  applied centrally.
- **No magic values / hard-coded assumptions:** Site origin and API origin are
  environment-driven; brand/site values and supported cities are centralised.
  Backend validation remains authoritative for money, dates, availability, and
  listing constraints.
- **No over-engineering:** No global client state library, UI dependency, CSS
  runtime, or duplicate backend layer was added.
- **Non-standard implementations flagged:** Native `<img>` is intentionally used
  for listing photos because backend/R2 signed URLs can use deployment-specific
  hosts. The server-only chat credential adapter exists because chat predates the
  cookie-auth API convention; it should be removed once chat reads `req.user`.
  Legal copy is explicitly marked as a draft requiring counsel. The backend's
  simulated or incomplete external integrations remain documented in
  `backend/README.md`.
  `StructuredData` uses React's `dangerouslySetInnerHTML` only for serialized
  JSON-LD; this is the standard Next.js SEO pattern and never receives raw user
  HTML.

The implementation meets the requested maintainability, security, performance,
SEO, TypeScript, and Tailwind requirements. The backend remains the source of
truth for domain rules and sensitive operations.
