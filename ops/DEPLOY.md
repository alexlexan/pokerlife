# Deploy — granite.so (novps)

**granite builds straight from GitHub.** App `pokerlife` (project «Trinity (private)») has three resources, each
connected to `alexlexan/pokerlife`, branch `main`, with its own source directory. A push to `main` rebuilds them.
granite builds with **Railpack** (auto-detected Node), not with our Dockerfiles: the Dockerfiles, `nginx/` and
`docker-compose.yml` are for running the whole stack on one machine.

GitHub Actions only checks: `.github/workflows/verify.yml` — lint (web), typecheck, tests for api/web/parser on
every push and PR.

## Resources

| Resource | Type | Dir | Port | Build command | Start command |
|---|---|---|---|---|---|
| `pokerlife-api` | Web app, Large | `api` | 4000 | `npx prisma generate && npm run build` | `npx prisma migrate deploy && node dist/index.js` (Railpack images have no `entrypoint.sh`) |
| `pokerlife-web` | Web app, Large | `web` | 3000 | auto (`npm run build`) | auto (`npm run start`) |
| `pokerlife-parser` | Worker, Large | `parser` | — | auto | auto |

Database: PostgreSQL 16 `ultimate-twila` (1 node), database `novpsdb`, user `admin`,
private `ultimate-twila.azoqwk.svc.novps.internal:16050`, max 22 connections. No PgBouncer: `DIRECT_DATABASE_URL`
is not needed (prisma.config.ts falls back to `DATABASE_URL`). Keep api at 1 replica (`STREAMS_CRON`).

Temporary addresses until the pokerlife.ru domains are attached:

| | public | private (between resources) |
|---|---|---|
| api | `https://prime-monique-dyumj.novps.app` | `prime-monique-dyumj.faesqewnpcyx.svc.novps.internal` |
| web | `https://prime-monique-mcnit.novps.app` | `prime-monique-mcnit.faesqewnpcyx.svc.novps.internal` |

## Environment (granite → app / resource → Environment)

Descriptions of every variable: `.env.example`. `CHANGE_ME` marks a value still to fill in.

**App-level (shared by all three):** `NODE_ENV=production`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`,
`S3_PUBLIC_URL`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `NOTION_TOKEN`. Secrets that two resources must share
(`NEXTAUTH_SECRET`, `API_JWT_SECRET` — api+web; `SYNC_SECRET` — api+parser; `REVALIDATE_SECRET` — api+web) also
belong here, once.

**api:** `PORT=4000`, `STREAMS_CRON=on`, `FRONTEND_URL` (web public URL), `WEB_INTERNAL_URL=http://<web-private>:3000`,
`DATABASE_URL=postgresql://admin:<password>@ultimate-twila.azoqwk.svc.novps.internal:16050/novpsdb`,
`AGENT_SECRET`, optional `AGENT_EDIT_SECRET`, `MEDIA_HOSTS`, `NOTION_FEEDBACK_DB_ID`, `TWITCH_CLIENT_ID`,
`TWITCH_CLIENT_SECRET`, `YOUTUBE_API_KEY`.

**web:** `PORT=3000`, `AUTH_TRUST_HOST=true`, `NEXTAUTH_URL` (web public URL), `NEXT_PUBLIC_API_URL` (api public URL),
`API_INTERNAL_URL=http://<api-private>:4000`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
**Build-time** (baked into the browser bundle — changing them needs a rebuild): `NEXT_PUBLIC_API_URL`,
`NEXT_PUBLIC_SITE_HOSTS` (web host(s), comma-separated), optional `NEXT_PUBLIC_PARTNERS_EMAIL`,
`NEXT_PUBLIC_PARTNERS_TELEGRAM`.

**parser:** `API_URL=http://<api-private>:4000`, `TELEGRAM_API_ID`, `TELEGRAM_API_HASH`, `NOTION_DATABASE_ID`,
`TG_SESSION_INIT` (first start only; afterwards the session lives in the DB).

Empty `SYNC_SECRET` / `AGENT_SECRET` / `REVALIDATE_SECRET` make the api reject those calls (fail closed) — never set
them to a guessable placeholder. Generate each with `openssl rand -base64 48`.

## Switching to pokerlife.ru

Resource → Settings → Domain: `pokerlife.ru` + `www.pokerlife.ru` on web, `api.pokerlife.ru` on api; DNS as the
dialog says. Then update `FRONTEND_URL`, `NEXTAUTH_URL`, `NEXT_PUBLIC_API_URL` (runtime and build-time),
`NEXT_PUBLIC_SITE_HOSTS`, the Google OAuth redirect URI, and redeploy web.

## What nginx did that granite does not

Security headers moved into the apps (web `next.config.ts`, api helmet with HSTS). Not carried over: per-IP rate
limits (the api has no limiter of its own), the `/agent/` IP allow-list (`nginx/agent-allow.conf`, empty anyway —
`AGENT_SECRET` still guards it), JSON bodies for nginx 413/429 (express's own `1mb` JSON cap still applies).
