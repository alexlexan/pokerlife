# My profile, part 4: linked accounts (Telegram, X) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The «Аккаунты» card on `/me` (Doop frame 5Nm0RY-e6L, «Мой профиль — настройки»). A user can:
- sign in with Telegram (Login Widget) as well as Google;
- link Telegram to a Google account and unlink it;
- link and unlink X (OAuth 2.0), shown on the profile only.

**Architecture:**
- The API token (web → API) gains a `provider` claim, `google` (default, old tokens) or `telegram`. `sub` stays the provider's account id. `resolveUser` finds or creates the user by `googleId` or `telegramId`.
- Telegram data is verified **only on the API**, the only place that holds `TELEGRAM_BOT_TOKEN`:
  - sign-in: a NextAuth Credentials provider `telegram` posts the widget data to `POST /auth/telegram`;
  - linking: `POST /me/accounts/telegram`.
- X: the web does the OAuth 2.0 PKCE dance in route handlers (client id and secret stay on the web server). It then passes the user's X access token to `POST /me/accounts/x`, and the API reads `GET https://api.x.com/2/users/me` with it. The X token is not stored.

**Tech Stack:** Express 5, Prisma 7, zod contracts, vitest (+ `api/test/fakePrisma.ts`); Next.js 16, NextAuth v5 (JWT), next-intl, TanStack Query, FSD (eslint-enforced).

---

## Decisions (keep them)

- **Schema `User`:**
  - `googleId String? @unique` and `email String? @unique`: both become optional, because a Telegram-only user has neither;
  - `telegramId String? @unique` (Telegram user id as a decimal string) and `telegramUsername String?`;
  - `xId String? @unique` and `xUsername String?`.
  - Migration `20261215120000_linked_accounts`, written by hand.
- **Merge rule: no automatic merges.** Linking a Telegram or X account that belongs to another user → 409 `account_taken`. The UI says «Этот Telegram уже привязан к другому аккаунту PokerLife» (X: same wording).
- **Sign-in methods:** Google and Telegram. X is not a sign-in method, only «Покажем ваш X в профиле».
  - A Telegram-only user cannot add Google in this part.
  - Unlinking Telegram is allowed only when `googleId` is set; otherwise 400 `last_login`.
  - Google has no unlink; the row shows «Основной».
  - X can always be unlinked.
- **Telegram widget check** (https://core.telegram.org/widgets/login#checking-authorization):
  - `secret = sha256(botToken)`;
  - `data_check_string` = every received field except `hash`, as `key=value`, sorted by key, joined with `\n`;
  - `hash` must equal `hmac_sha256(data_check_string, secret)` as hex, compared timing-safe;
  - `auth_date` must be no older than 24 h and no more than 5 min in the future.
- **Telegram profile on sign-up:** `name` = `first_name + " " + last_name` (trimmed), `image` = `photo_url`, `telegramUsername` = `username`.
  - These refresh on every sign-in, like Google fields do today.
  - `email` stays null.
- **API token:** web `signApiToken` adds `provider`. `verifyApiToken` returns `provider: payload.provider === "telegram" ? "telegram" : "google"`.
  - The `resolveUser` cache key becomes `${provider}:${sub}`.
  - `forgetUser` takes the internal **user id** and drops every entry with that id. Update the caller in `routes/comments.ts`.
- **Web session:** `token.provider` is set in the jwt callback:
  - `account.provider === "telegram"` → `token.id = user.id` (the Telegram id) and `provider: "telegram"`;
  - Google as today, with `provider: "google"`;
  - an old token without `provider` means google.
- **Env**, all optional: when a value is missing the feature hides and nothing breaks.
  - api: `TELEGRAM_BOT_TOKEN` — the only Telegram setting. Public `GET /auth/telegram/config` → `{botId}` (the token's part before `:`, null when unset).
  - web runtime, not `NEXT_PUBLIC`: `X_CLIENT_ID`, `X_CLIENT_SECRET`. The public base URL comes from `AUTH_URL || NEXTAUTH_URL`.
  - Server components read the bot id from the API (server fetch, revalidate 300 s) and the X env, and pass `telegramBotId: string | null` and `xEnabled: boolean` down as props.
  - Add them to `.env.example` and `ops/DEPLOY.md`. Never edit the owner-only `.env*` files.
- **Telegram buttons are ours, not the embedded widget** (its `data-onauth` needs `eval`, which the CSP forbids): telegram-widget.js is loaded once, and a click calls `Telegram.Login.auth({bot_id, request_access: "write"}, cb)` (popup; `false` = cancelled).
- **Return paths** (`callbackUrl`, X `return`): one helper, `safePath` in `shared/lib` — `new URL(raw, "http://x")` must keep that origin, raw starts with `/`, no control characters or `\`.
- **Sign-in page** `/[locale]/sign-in?callbackUrl=…`: «Войти через Google» button, plus «Войти через Telegram» when the bot is configured; `noindex`.
  - Every `signIn("google")` call site (about 10, `grep -rn 'signIn("google")' web/src`) goes to it through one helper, `goToSignIn()` in `shared/api`.
  - The helper redirects to `/sign-in?callbackUrl=<current path>`, keeping the locale prefix.
  - Exception: when no Telegram bot is configured, the sign-in page itself just shows the single Google button. Keep it simple: no auto-redirect.
- **CSP** (`web/next.config.ts`): add `https://telegram.org` to `script-src` and `https://oauth.telegram.org` to `frame-src`.
- **X OAuth 2.0:**
  - `GET /api/link/x/start` (signed-in only, else redirect to sign-in):
    - generates `state` and a PKCE verifier and stores them in an httpOnly, SameSite=Lax cookie `x_link` (10 min, path `/api/link/x`) together with the return path (`/me` or `/en/me`);
    - redirects to `https://x.com/i/oauth2/authorize?response_type=code&client_id=…&redirect_uri=<base>/api/link/x/callback&scope=users.read%20tweet.read&state=…&code_challenge=…&code_challenge_method=S256`.
  - `GET /api/link/x/callback`:
    - checks `state`;
    - exchanges the code at `https://api.x.com/2/oauth2/token` (Basic auth with client id and secret, `grant_type=authorization_code`, `code_verifier`);
    - calls the API `POST /me/accounts/x {accessToken}` with the session's API token;
    - clears the cookie and redirects to `<return>?linked=x` or `<return>?link_error=<code>`.
  - A denied consent (`error=access_denied`) → `link_error=cancelled`.
- **API endpoints:**
  - `POST /auth/telegram` (public, rate-limited like other public writes, if a limiter exists) — body: widget fields → 200 `{id, name, username, photoUrl}`, or 401 `invalid_telegram`, or 503 `telegram_off` when no bot token.
  - `GET /me/accounts` → `{google: {email} | null, telegram: {username, name} | null, x: {username} | null}`.
  - `POST /me/accounts/telegram` (widget fields) → the accounts DTO; errors 401 `invalid_telegram`, 409 `account_taken`, 503 `telegram_off`.
  - `DELETE /me/accounts/telegram` → DTO; error 400 `last_login`.
  - `POST /me/accounts/x {accessToken}` → DTO; errors 502 `x_failed`, 409 `account_taken`.
  - `DELETE /me/accounts/x` → DTO.
  - Contracts go in `api/src/contracts/accounts.ts`; run `npm run contracts` to regenerate `web/src/types/contracts.d.ts`.
- **Profile email:** `profile.email` becomes `string | null` in the contract. Feedback, the notion formatter and comment bans by email must handle null (ban by email simply won't find TG-only users).
- **UI («Аккаунты» card, per the design):**
  - title «Аккаунты», subtitle «Входите любым из привязанных способов. Telegram нужен ещё и для уведомлений в бота.»;
  - three rows: Google (email, «Основной» chip), Telegram (`@username` or the name, «Отвязать» / «Привязать» opening the Telegram popup), X (`@username`, «Отвязать» / «Привязать»);
  - an unlinked row has a dashed border and the subtitle «Покажем ваш X в профиле» / «Вход и уведомления в бота»;
  - a green dot before a linked account's handle;
  - rows for unconfigured providers are hidden;
  - the card goes under `ProfileCard` in `widgets/profile-settings`;
  - after `?linked=x` / `?link_error=…`, show a one-line notice in the card and remove the param from the URL.
- **FSD:**
  - `features/link-accounts`: the api hooks `useAccounts`, `useLinkTelegram`, `useUnlink`, plus `useTelegramLogin(botId)` (loads telegram-widget.js once, opens the popup) and `AccountRow`;
  - `widgets/profile-settings` composes `AccountsCard`;
  - the sign-in page lives in `app/[locale]/sign-in/` and uses `useTelegramLogin` from `features/link-accounts` and passes the user to `signIn("telegram")`.
- «Выйти из аккаунта» / «Удалить аккаунт» from the design are **not** in this part.

## Tasks

Each task: tests first, run them, implement, run api/web checks for the touched side, then commit with a message in Russian (style `api(accounts): …`, `web(accounts): …`), ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

### Task 1: Schema + migration
- `api/prisma/schema.prisma` User fields as in Decisions.
- `api/prisma/migrations/20261215120000_linked_accounts/migration.sql`:
  - `ALTER TABLE "User" ALTER COLUMN "googleId" DROP NOT NULL, ALTER COLUMN "email" DROP NOT NULL, ADD COLUMN "telegramId" TEXT, ADD COLUMN "telegramUsername" TEXT, ADD COLUMN "xId" TEXT, ADD COLUMN "xUsername" TEXT;`
  - unique indexes `User_telegramId_key` and `User_xId_key`.
- Run `cd api && npx prisma migrate deploy && npx prisma generate`, then fix the tsc errors this causes (`email`/`googleId` nullable: `forgetUser` caller, `notionFeedback`, feedback route, profile contract `email: z.string().nullable()`).

### Task 2: `lib/telegram/verify.ts`
- `verifyTelegramAuth(data: Record<string,string>, botToken: string, now = Date.now()): TelegramUser | null`, with `TelegramUser = {id, firstName, lastName, username, photoUrl, authDate}`.
- Tests: compute a valid hash in the test with node `crypto`, then check: valid passes; tampered field, wrong hash, stale (>24h), future (>5min) and missing hash/id all fail; extra unknown fields take part in the check string.
- Also `telegramBody` zod: `id` (digits), `first_name`, optional `last_name`/`username`/`photo_url`, `auth_date` (digits), `hash` (64 hex). Values arrive as strings or numbers; coerce to strings.

### Task 3: token provider + resolveUser
- `lib/apiToken.ts`: `ApiClaims` gains `provider: "google" | "telegram"`; tests in `apiToken.test.ts`: provider read, a missing one defaults to google.
- `lib/users.ts`:
  - google branch as today;
  - telegram branch: `upsert where {telegramId: sub}`, profile fields name/image from claims, `telegramUsername` from a new optional `username` claim;
  - cache key `${provider}:${sub}`;
  - `forgetUser(userId)` drops entries by id; update `routes/comments.ts`.
- Tests for both branches with fakePrisma.

### Task 4: `POST /auth/telegram`
- Router `routes/auth.ts` mounted at `/auth` in the app (look at how other routers are mounted in `api/src/app.ts` or `index.ts`).
- 503 `telegram_off` with no `TELEGRAM_BOT_TOKEN`; 400 on a bad body; 401 `invalid_telegram`.
- Returns `{id, name, username, photoUrl}`; creates no user (the first authenticated request does that through `resolveUser`).
- Tests.

### Task 5: `/me/accounts` routes + contracts
- `routes/me-accounts.ts`, mounted in `me.ts` like `meSubscriptionsRouter`; contracts in `contracts/accounts.ts` (`AccountsDto`).
- `POST /me/accounts/telegram`:
  - verify;
  - if another user has that `telegramId` → 409 `account_taken`;
  - if this user already has it → return the DTO;
  - otherwise set `telegramId`/`telegramUsername`; a unique violation P2002 → 409.
- `DELETE /me/accounts/telegram`: `last_login` when `googleId` is null.
- `POST /me/accounts/x`:
  - `fetch("https://api.x.com/2/users/me", {headers: {Authorization: "Bearer " + token}, signal: AbortSignal.timeout(10_000)})`;
  - non-2xx or missing `data.id`/`data.username` → 502 `x_failed`;
  - then the same taken/link logic on `xId`/`xUsername`.
  - Inject fetch for tests (module-level `let xFetch = fetch` with a test setter, or a param).
- `DELETE /me/accounts/x`.
- Banned users may still link and unlink, since that is not public content.
- Run `npm run contracts`. Tests for each branch.

### Task 6: web auth — Telegram provider + provider claim
- `web/src/lib/auth.ts`:
  - add a `Credentials({id: "telegram", credentials: {}, authorize})` provider;
  - `authorize` posts the raw widget fields to `${API_URL internal or NEXT_PUBLIC_API_URL}/auth/telegram` (find how server-side web code calls the API; reuse that base URL) and returns `{id, name, image: photoUrl, username}` or null;
  - jwt callback sets `token.provider` and `token.username`;
  - `signApiToken` includes `provider` and `username`.
- Session type: `session.user.provider`.
- Unit-test `authorize` if the codebase has tests near `lib/auth`; otherwise test a small extracted `telegramAuthorize(fields, fetchImpl)`.

### Task 7: `features/link-accounts` (api hooks + TelegramLoginButton)
- `useAccounts()` (query key `["me","accounts"]`, token from `useAccessToken`), `useLinkTelegram()`, `useUnlink(provider)`; on success they set the query data.
- `TelegramLoginButton({bot, onAuth, size?})`:
  - injects `<script async src="https://telegram.org/js/telegram-widget.js?22" data-telegram-login={bot} data-size="medium" data-radius="999" data-userpic="false" data-request-access="write" data-onauth="__plTgAuth(user)">` into a div ref;
  - registers `window.__plTgAuth` → `onAuth`, and cleans it up on unmount.
- `AccountRow` presentational (icon, title, subtitle with optional green dot, action slot, dashed when unlinked).
- Texts in `web/messages/ru.json` / `en.json` under `me.accounts` (+ `signIn` namespace for the page).
- Tests: hooks with the existing test helpers, plus a render test of `AccountRow`.

### Task 8: `AccountsCard` in `widgets/profile-settings`
- Rows per the decisions; props `telegramBot: string | null`, `xEnabled: boolean`, passed from `app/[locale]/me/page.tsx`, which reads `process.env.TELEGRAM_BOT_USERNAME` and `!!(X_CLIENT_ID && X_CLIENT_SECRET)`.
- The X «Привязать» is a plain `<a href="/api/link/x/start?return=<current locale /me path>">`.
- Notices for `linked` / `link_error` (`account_taken`, `x_failed`, `cancelled`, `invalid_telegram`, `last_login`, other → generic).
- Tests for row states.

### Task 9: X link route handlers
- `web/src/app/api/link/x/start/route.ts` and `callback/route.ts`; the pure helpers (PKCE, URL building, cookie payload) go in `web/src/lib/x-link.ts` with tests.
- `return` must start with `/` and not `//`; otherwise use `/me`.
- If X isn't configured → redirect to `return` with `link_error=x_off`.

### Task 10: Sign-in page + `goToSignIn` + CSP
- `app/[locale]/sign-in/page.tsx` (server: reads the bot env, `robots noindex`) + a client component:
  - Google button → `signIn("google", {callbackUrl})`;
  - Telegram widget → `signIn("telegram", {...user, callbackUrl})`;
  - `callbackUrl` must be a same-site path, else `/`.
- `goToSignIn()` in `shared/api`: `window.location.assign(`${localePrefix}/sign-in?callbackUrl=${encodeURIComponent(location.pathname + location.search)}`)`, where the locale prefix comes from the current path (`/en` or none). Replace every `signIn("google")` call site with it. Keep `useAuthGuard` behaviour.
- CSP additions in `web/next.config.ts`.
- `.env.example` and `ops/DEPLOY.md`: document `TELEGRAM_BOT_TOKEN` (api), `TELEGRAM_BOT_USERNAME`, `X_CLIENT_ID`, `X_CLIENT_SECRET` (web), BotFather `/setdomain`, and the X callback URL `<site>/api/link/x/callback`.

### Task 11: Final checks
- api: `npx vitest run`, `npx tsc --noEmit`.
- web: `rm -rf .next && npx tsc --noEmit`, `npx eslint .`, `npx vitest run`.
- Browser check on local dev (Telegram and X need real keys and a public domain; check the hidden/disabled states and the sign-in page).
