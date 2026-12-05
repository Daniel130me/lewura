# Lewura Web

Lewura's frontend is a **Next.js App Router + React + TypeScript** application.
The Express backend remains in the separate \`backend/\` directory.

## 1. Run the application locally

You need Node.js 20 or newer.

Terminal 1 — start the existing API:

\`\`\`bash
cd backend
npm install
npm run dev
\`\`\`

Terminal 2 — start Next.js:

\`\`\`bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
\`\`\`

Open http://localhost:3000.

The frontend sends requests to \`/api/*\`. Next.js forwards those requests to
\`API_ORIGIN\` (the Express API). The browser therefore uses one origin for
pages, authentication cookies and API calls.

## 2. Folder guide

\`\`\`text
frontend/
  src/
    app/                 Pages and URLs (one folder per route)
    components/          Reusable pieces of the interface
    lib/
      api/               API request helper and shared response types
      constants.ts       Options shared by forms and pages
      format.ts          Currency, date and text formatting
  public/                Static images and icons
  next.config.ts         Next.js settings and backend API proxy
\`\`\`

### Where to make common changes

- Change brand colours, spacing and responsive rules in \`src/app/globals.css\`.
- Change the top navigation in \`src/components/site-header.tsx\`.
- Change the mobile navigation in \`src/components/mobile-nav.tsx\`.
- Change a property card once in \`src/components/listing-card.tsx\`; every page
  that uses it receives the improvement.
- Add a page by creating a folder under \`src/app\` with a \`page.tsx\` file.
  For example, \`src/app/help/page.tsx\` becomes \`/help\`.
- Put shared API calls in \`src/lib/api\`; do not scatter raw backend URLs
  throughout page components.

## 3. API and authentication

The backend is the source of truth for users, listings, bookings, verification,
payments and uploads. This frontend intentionally does not create a second
database or duplicate business rules.

- \`src/lib/api/client.ts\` adds the existing session token and sends cookies.
- \`src/components/auth-provider.tsx\` restores and shares the signed-in user.
- \`src/components/wishlist-provider.tsx\` keeps the wishlist in sync with the
  existing \`/api/sync/wishlist\` endpoint.
- \`next.config.ts\` proxies \`/api/*\` to the Express backend using
  \`API_ORIGIN\`.

The existing authentication endpoints and session storage key
(\`lw_session\`) are retained so existing accounts continue to work.

## 4. Coding conventions

1. Use TypeScript for every new page and component.
2. Keep page components focused on page layout and page-specific state.
3. Move repeated UI into \`components/\`.
4. Keep API response types in \`lib/api/types.ts\`.
5. Keep server-side business rules in the Express backend. Do not calculate
   booking totals, commissions or payment outcomes in the browser.
6. Use semantic HTML, visible labels, keyboard-accessible controls and
   responsive CSS.
7. Prefer small, named functions over deeply nested callbacks.
8. Add a short comment when a decision is not obvious; avoid comments that
   simply repeat what the code already says.

## 5. Production build

\`\`\`bash
npm run typecheck
npm run lint
npm run build
npm start
\`\`\`

Render should use:

- Build command: \`cd frontend && npm install --no-audit --no-fund && npm run typecheck && npm run build\`
- Start command: \`cd frontend && npm start\`
- Environment variable: \`API_ORIGIN=https://lewura-api.onrender.com\`

## 6. Design reference

The original approved design source remains in \`upload/lewura.html\` for
reference only. It is not served by Next.js. The React components use the
same Lewura identity: Plus Jakarta Sans, purple accents, warm off-white
surfaces, rounded cards and clear verification cues.
