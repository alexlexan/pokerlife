# Deploy — granite.so (novps)

**GitHub Actions builds the images, granite runs them** (same scheme as Arkada finance).
`.github/workflows/build-image.yml` builds each app with its own Dockerfile and pushes
`nl.registry.novps.app/pokerlife/<app>:<sha>` and `:<env>-latest`; each granite resource of app `pokerlife`
(project «Trinity (private)») follows its `production-latest` tag and redeploys when it moves. A push to `main`
builds only the apps whose folders changed; Actions → Build and Push Images → Run workflow builds any branch/app.
`.github/workflows/verify.yml` — lint (web), typecheck, tests for api/web/parser on every push and PR.

Not granite's own GitHub source: granite's build (Railpack) ignores our Dockerfiles and wrote every resource of a
monorepo into one image tag (`alexlexan-pokerlife:main`), so web and parser ran the api image (tried 2026-12-03).

GitHub setup (repo Settings): secrets `NOVPS_REGISTRY_USERNAME` / `NOVPS_REGISTRY_PASSWORD` — an access key of
registry namespace `pokerlife` (granite → Registry → pokerlife → access keys; keys are per namespace);
Environment `production` → variables `NEXT_PUBLIC_API_URL` (api public URL), `NEXT_PUBLIC_SITE_HOSTS`
(web host(s), comma-separated), optional `NEXT_PUBLIC_PARTNERS_EMAIL`, `NEXT_PUBLIC_PARTNERS_TELEGRAM`,
`NEXT_PUBLIC_GA_ID` (GA4 measurement id `G-…`; empty = no analytics).

## Resources

| Resource | Type | Image | Port |
|---|---|---|---|
| `api` | Web app, Large | `pokerlife/api:production-latest` (entrypoint runs `prisma migrate deploy`) | 4000 |
| `web` | Web app, Large | `pokerlife/web:production-latest` | 3000 |
| `parser` | Worker, Large | `pokerlife/parser:production-latest` | — |

No build/start command overrides: the Dockerfiles' own CMD/ENTRYPOINT run. Source «Granite Registry», namespace
`pokerlife`, credentials — the pull key granite creates with the resource. A resource's source type cannot be
changed afterwards (GitHub ↔ registry): switching means a new resource, and with it a new `*.novps.app` address.

Database: PostgreSQL 16 `ultimate-twila` (1 node), database `novpsdb`, user `admin`,
private `ultimate-twila.azoqwk.svc.novps.internal:16050`, max 22 connections. No PgBouncer: `DIRECT_DATABASE_URL`
is not needed (prisma.config.ts falls back to `DATABASE_URL`). Keep api at 1 replica (`STREAMS_CRON`).

Temporary addresses until the poker-loop.com domains are attached:

| | public | private (between resources) |
|---|---|---|
| api | `https://prime-monique-ipqtk.novps.app` | `prime-monique-ipqtk.faesqewnpcyx.svc.novps.internal` |
| web | `https://prime-monique-oudnu.novps.app` | `prime-monique-oudnu.faesqewnpcyx.svc.novps.internal` |

## Environment (granite → app / resource → Environment)

Descriptions of every variable: `.env.example`. `CHANGE_ME` marks a value still to fill in.

**App-level (shared by all three):** `NODE_ENV=production`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`,
`S3_PUBLIC_URL`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `NOTION_TOKEN`. Secrets that two resources must share
(`NEXTAUTH_SECRET`, `API_JWT_SECRET` — api+web; `SYNC_SECRET` — api+parser; `REVALIDATE_SECRET` — api+web) also
belong here, once.

**api:** `PORT=4000`, `STREAMS_CRON=on`, `ACHIEVEMENTS_CRON` (default on; `off` disables the daily achievements job), `FRONTEND_URL` (web public URL), `WEB_INTERNAL_URL=http://<web-private>:3000`,
`DATABASE_URL=postgresql://admin:<password>@ultimate-twila.azoqwk.svc.novps.internal:16050/novpsdb`,
`AGENT_SECRET`, `AGENT_ADMIN_SECRET` (operator routes, ops/README.md), optional `AGENT_EDIT_SECRET`, `MEDIA_HOSTS`, `NOTION_FEEDBACK_DB_ID`, `TWITCH_CLIENT_ID`,
`TWITCH_CLIENT_SECRET`, `YOUTUBE_API_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (notifications, below).

**web:** `PORT=3000`, `AUTH_TRUST_HOST=true`, `NEXTAUTH_URL` (web public URL), `NEXT_PUBLIC_API_URL` (api public URL),
`API_INTERNAL_URL=http://<api-private>:4000`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. The `NEXT_PUBLIC_*` that the
browser sees are baked in at build time from the GitHub Environment (above) — changing them needs a rebuild.

**parser:** `API_URL=http://<api-private>:4000`, optional `PARSER_HEALTHCHECK_URL` (ops/README.md «Парсер: сигнал, что жив»), `TELEGRAM_API_ID`, `TELEGRAM_API_HASH`, `NOTION_DATABASE_ID`,
`TG_SESSION_INIT` (first start only; afterwards the session lives in the DB).
Optional X reader (`parser/src/x/`): `X_BEARER_TOKEN` (app bearer token from the X developer console; unset = off),
`X_MONTHLY_BUDGET_USD` (default 50 — the reader stops when the month's post reads reach it, spread evenly per day),
`X_POLL_MINUTES` (default 30), `X_BILL_MEDIA` (default 1: media objects counted as billed reads; 0 once the console
shows they are free). Spend counters are the `x:usage:*` keys of the Config table. The reader also gives an X media source without an avatar its X profile picture (on our CDN, `assets/avatars/x/`; one paid user lookup, at most 3 tries per source — `x:avatar-tried`); an avatar set by hand is never replaced. Buy console credits without auto
top-up: they are the hard ceiling if the code ever miscounts.

**Linked accounts (/me «Аккаунты»), all optional** — unset = the feature is hidden, nothing breaks:
- api `TELEGRAM_BOT_TOKEN` — the only Telegram setting. The api checks the login signature and gives the web the
  public bot id (`GET /auth/telegram/config`, the token's part before `:`); the web caches it for 5 minutes, so the
  Telegram buttons appear within 5 minutes of setting the token (api restart, no web rebuild).
- web `X_CLIENT_ID`, `X_CLIENT_SECRET` — runtime env read by the server, so a restart is enough (no rebuild). The X
  callback is built from `NEXTAUTH_URL` (or `AUTH_URL`).
- Telegram bot: in @BotFather `/newbot` (gives the token), then `/setdomain` → the site's domain (e.g.
  `poker-loop.com`); the login popup works only on that domain. The same bot later sends notifications.
- X app (developer.x.com → the app → User authentication settings): App permissions **Read**, Type of App **Web App,
  Automated App or Bot** (confidential client), Callback URI `https://<domain>/api/link/x/callback`, Website URL
  `https://<domain>`. Keys and tokens → OAuth 2.0 Client ID and Client Secret → `X_CLIENT_ID`, `X_CLIENT_SECRET`.
  When the domain changes (e.g. switching to poker-loop.com), update the callback and `/setdomain` too.
- The api rate-limits failed Telegram checks per visitor IP, which the web reads from the `X-Real-IP` request header.

**Notifications (/me «Уведомления»), api only** — the web needs no new env; unset = that channel's tile is disabled:
- Telegram: the same `TELEGRAM_BOT_TOKEN` bot. Linking asks for write access, so it can message every user who linked
  Telegram; a user who blocked the bot gets their Telegram switch turned off.
- Browser push: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:<owner address>`). Generate the
  key pair once with `npx web-push generate-vapid-keys` and keep it: new keys void every browser subscription.
  The web reads the public key from `GET /notifications/config` (no rebuild).
- `NOTIFY_CRON` — the dispatcher (every minute) is on by default; `off` disables it on this instance. It claims rows
  atomically (`FOR UPDATE SKIP LOCKED`), so it is safe to run on several api instances — nothing is sent twice.
- Check after setting: /me → «Отправить тестовое» in the «Уведомления» card (once a minute) shows per channel
  «отправлено / выключено / заблокировано / ошибка».

**News in our Telegram channels, api only** (`api/src/lib/tgNews/`), unset = off:
- `TELEGRAM_NEWS_RU=@pokerloop_ru`, `TELEGRAM_NEWS_EN=@pokerloop`; the sender is the `TELEGRAM_BOT_TOKEN` bot. Add it to
  each channel as an admin with the rights to post, edit and delete messages.
- Only «Новости» go out, one post per channel every 10 minutes, starting from the first run with the variable set. Edits
  and hiding a post on the site are repeated in the channel. Problems are in the api log under `[tg-news]`.

**IndexNow** (`api/src/lib/indexNow.ts`), no env of its own: after a post is published, edited or hidden the api sends its
URLs to Bing, Yandex and the other IndexNow engines (Google does not take part). On only with `NODE_ENV=production` and
`FRONTEND_URL=https://poker-loop.com`. The key is public: `web/public/<key>.txt`, so deploy web before api. The api log
shows each send under `[indexnow]`.

Empty `SYNC_SECRET` / `AGENT_SECRET` / `REVALIDATE_SECRET` make the api reject those calls (fail closed) — never set
them to a guessable placeholder. Generate each with `openssl rand -base64 48`.

## Switching to poker-loop.com

Resource → Settings → Domain: `poker-loop.com` + `www.poker-loop.com` on web, `api.poker-loop.com` on api; DNS as the
dialog says. Then update `FRONTEND_URL`, `NEXTAUTH_URL`, `NEXT_PUBLIC_API_URL` (granite and the GitHub Environment),
`NEXT_PUBLIC_SITE_HOSTS` (GitHub Environment), the Google OAuth redirect URI, the Telegram bot domain (`/setdomain`) and
the X callback URI, and run the build for web.

## What nginx did that granite does not

Security headers moved into the apps (web `next.config.ts`, api helmet with HSTS). Not carried over: per-IP rate
limits (the api has no limiter of its own), the `/agent/` IP allow-list (`nginx/agent-allow.conf`, empty anyway —
`AGENT_SECRET` still guards it), JSON bodies for nginx 413/429 (express's own `1mb` JSON cap still applies).

## Newsroom CLI against prod

The prod parser is the main one (since 2026-12-03); it owns the TG session (stored in the prod DB) and writes TG
cards into the Notion database. `parser/bin/nr` / `nr-admin` read `parser/.env` (local api) by default; with
`DOTENV_CONFIG_PATH=.env.prod.local` (git-ignored copy of `parser/.env` that differs in exactly these: prod `API_URL`,
`AGENT_SECRET`, `SYNC_SECRET` and `NOTION_DATABASE_ID` = Notion «Редакция»; local points at «Редакция — ТЕСТ»; optional
extras only prod needs — `HEALTHCHECK_URL`, `AGENT_EDIT_SECRET`, `NEWSROOM_LESSONS_BRANCH`, see ops/README.md) the same
commands go to prod. Never run `tg info` with the prod env from the Mac — it logs in with the prod parser's TG session
(AUTH_KEY_DUPLICATED risk); `newsroom/guides/operator.md` «Сайты и Telegram» has the prod way. A new TG channel without
a read position fetches its last 50 messages: set it first —
`DOTENV_CONFIG_PATH=.env.prod.local parser/bin/nr-admin tg position <channel> --set <id>`.
