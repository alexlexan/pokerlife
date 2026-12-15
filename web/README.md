# PokerLife — web

Next.js 16 (App Router) frontend of poker-loop.com: news feed, players, events/series, streams. RU (default) / EN.
Before writing code read `AGENTS.md` (this Next.js differs from older versions).

## Stack
- Next.js 16, Tailwind v4, shadcn/ui on base-ui (no `asChild` — use `render={…}`), TanStack Query.
- i18n: next-intl, messages in `messages/ru.json` and `messages/en.json`; routes under `src/app/[locale]`.
- Auth: NextAuth (JWT, Google). Data: the Express API in `../api` (`src/lib/api-url.ts`: `API_INTERNAL_URL` on the
  server, `NEXT_PUBLIC_API_URL` in the browser).
- Cache: the API calls `POST /api/revalidate` (`REVALIDATE_SECRET`) when posts, players or series change.

## Run
```bash
npm install
npm run dev        # http://localhost:3000, API expected at NEXT_PUBLIC_API_URL (default http://localhost:4000)
npm test           # vitest
npm run lint
npm run build
```
Local env: `web/.env.local` (see the root `.env.example`). Production: granite.so, image built by GitHub Actions — see `../ops/DEPLOY.md` (`../docker-compose.yml` is the old single-machine stack).
