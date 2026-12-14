# Lewura web

Next.js App Router frontend written in strict TypeScript and styled with
Tailwind CSS. The Express API remains in `../backend` and is exposed through
the same-origin `/api` rewrite in `next.config.ts`.

## Start locally

```bash
cd backend
npm install
npm run dev

# In another terminal
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`.

## Structure

- `src/app` — routes, layouts, metadata, sitemap and robots policy.
- `src/components` — reusable UI and focused interactive features.
- `src/lib/api.ts` — server-only API transport.
- `src/lib/browser-api.ts` — browser API transport.
- `src/lib/types.ts` — typed backend response models.
- `src/lib/site.ts` — brand and canonical URL configuration.

Public pages are Server Components so content and metadata are present in the
initial HTML. Forms and account-only views opt into client rendering. Styling
uses Tailwind utilities; `globals.css` only imports Tailwind and defines shared
design tokens and base behavior.
