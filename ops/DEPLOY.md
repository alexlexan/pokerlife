# Deploy — granite.so (novps)

The scheme is the same as arkada-finance: **GitHub Actions builds the images and pushes them to the novps registry;
each granite resource runs the `<env>-latest` tag and redeploys by itself when the tag is updated**
(«automatic · Docker image updated» in the panel). There is no SSH, no docker-compose and no nginx on the server:
the platform terminates TLS and routes domains.

```
nl.registry.novps.app/pokerlife/<app>:<sha>               immutable, for rollback
nl.registry.novps.app/pokerlife/<app>:production-latest   what runs on granite
```

## Workflows

- `.github/workflows/verify.yml` — every push/PR: `npm ci`, lint (web), typecheck, tests for `api`, `web`, `parser`.
- `.github/workflows/build-image.yml` — build + push.
  - push to `main` → only the apps whose folder changed, tag `production-latest`;
  - by hand (Actions → Build and Push Images → Run workflow) → any branch, `all|web|api|parser`, `production|staging`.

## One-time setup

### granite.so panel
1. **Registry** → namespace `pokerlife` (EU / Netherlands) — created 2026-12-03.
2. **Databases** → PostgreSQL, 1 node, attached to the PokerLife app. Copy its private connection string.
3. **Apps** → Create app `pokerlife`, three resources:

| Resource | Type | Image | HTTP port | Health check | Domain |
|---|---|---|---|---|---|
| `web` | Web app | `…/pokerlife/web:production-latest` | 3000 | HTTP `/api/health` | `pokerlife.ru`, `www.pokerlife.ru` |
| `api` | Web app | `…/pokerlife/api:production-latest` | 4000 | HTTP `/health/ready` | `api.pokerlife.ru` |
| `parser` | Worker | `…/pokerlife/parser:production-latest` | — | — | — |

   `api` runs `prisma migrate deploy` on start (`api/entrypoint.sh`); keep it at **1 replica** (the streams checker
   must run in exactly one process, see `STREAMS_CRON` in `.env.example`).
4. DNS: point `pokerlife.ru`, `www`, `api` to granite as the panel's Domain dialog says.

### GitHub repo (Settings)
- **Secrets → Actions**: `NOVPS_REGISTRY_USERNAME`, `NOVPS_REGISTRY_PASSWORD` — an access key of the `pokerlife`
  namespace (granite → Registry → pokerlife → Settings). Keys are per namespace: arkada's keys do not push here.
- **Environments → `production`** (and `staging` if used) → **Variables** — build-time, baked into the web bundle:
  `NEXT_PUBLIC_API_URL` (= `https://api.pokerlife.ru`, required — the build fails without it),
  `NEXT_PUBLIC_SITE_HOSTS` (default `pokerlife.ru,www.pokerlife.ru`), `NEXT_PUBLIC_PARTNERS_EMAIL`,
  `NEXT_PUBLIC_PARTNERS_TELEGRAM`. Changing any of them needs a web rebuild.

## Runtime environment (granite → resource → Environment)

Values as in the root `.env`; descriptions in `.env.example`. `<api-private>` / `<web-private>` are the resources'
private addresses (`…svc.novps.internal`, Overview → Endpoints → Private) — services talk to each other there,
not over the public domain.

**api**: `NODE_ENV=production`, `PORT=4000`, `DATABASE_URL` and `DIRECT_DATABASE_URL` (both = managed Postgres URL;
no PgBouncer here), `NEXTAUTH_SECRET`, `API_JWT_SECRET`, `FRONTEND_URL=https://pokerlife.ru`, `SYNC_SECRET`,
`AGENT_SECRET`, `AGENT_EDIT_SECRET`, `S3_*`, `MEDIA_HOSTS`, `NOTION_TOKEN`, `NOTION_FEEDBACK_DB_ID`, `SITEMAP_CHUNK`,
`TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `YOUTUBE_API_KEY`, `STREAMS_CRON=on`,
`WEB_INTERNAL_URL=http://<web-private>:3000`, `REVALIDATE_SECRET`.

**web**: `NODE_ENV=production`, `NEXTAUTH_URL=https://pokerlife.ru`, `NEXTAUTH_SECRET`, `API_JWT_SECRET`,
`AUTH_TRUST_HOST=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_API_URL` (same as the build var),
`API_INTERNAL_URL=http://<api-private>:4000`, `SITEMAP_CHUNK`, `REVALIDATE_SECRET`.

**parser**: `NODE_ENV=production`, `TELEGRAM_API_ID`, `TELEGRAM_API_HASH`, `NOTION_TOKEN`, `NOTION_DATABASE_ID`,
`API_URL=http://<api-private>:4000`, `SYNC_SECRET`, `S3_*`, `S3_PUBLIC_URL`, `TG_SESSION_INIT` (only for the first
start; afterwards the session lives in the DB).

Secrets shared by several resources can live once in granite **Secrets** and be referenced from each resource.

## Rollback

Resource → Settings → Docker Image → set `…/<app>:<old sha>` (the sha tags are in the workflow run summaries).
Back to auto-deploy: set it to `…:production-latest` again.

## What nginx did that granite does not

`nginx/` and `docker-compose.yml` stay for running the whole stack on one machine; on granite they are unused.
Security headers moved into the apps (web `next.config.ts`, api helmet with HSTS). Not carried over:
- per-IP **rate limits** (10 r/s api/web, 5 r/s `/agent/`) — the api has no limiter of its own;
- `/agent/` IP allow-list (`nginx/agent-allow.conf`, currently empty) — `AGENT_SECRET` still guards it;
- JSON bodies for nginx 413/429 — express's own `1mb` JSON cap still applies.
