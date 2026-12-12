# My profile, part 5: notifications — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The «Уведомления» card on `/me` (Doop frame 5Nm0RY-e6L, right column «Куда присылать») and the senders behind it:
- a followed stream or player's channel went live;
- a followed player or media published a new post;
- a followed player had a big result.

Delivery goes through the Telegram bot and browser push. Quiet hours and every switch are honoured. After the merge the owner only sets env values.

**Architecture:**
- **Outbox.** Detectors write rows to a `Notification` table. One dispatcher cron in the API sends due rows through the channels and marks them sent.
- **Detectors are scanners, not hooks in every write path.** Posts are published from several routes, so a scanner over recent rows with `notifiedAt IS NULL` catches every path.
- **Exception: stream live.** It is detected in `jobs/streams-cron.ts`, where the offline→live transition is known.

**Tech Stack:** Express 5, Prisma 7, vitest + fakePrisma; `web-push` (npm) for VAPID push; Telegram Bot API `sendMessage` over fetch; Next.js 16, TanStack Query, FSD.

---

## Decisions (keep them)

### Channels
- **Telegram:**
  - The bot is `TELEGRAM_BOT_TOKEN`, already used for login.
  - Telegram login and linking ask `request_access: "write"`, so the bot may message any user with `telegramId`; no /start is needed.
  - Send with `POST https://api.telegram.org/bot<token>/sendMessage {chat_id: telegramId, text, parse_mode: "HTML", link_preview_options: {is_disabled: false}}`.
  - Escape HTML in names and titles.
  - On 403 (the user blocked the bot), set `NotificationSettings.telegram = false` and `telegramBlockedAt = now`.
- **Browser push:**
  - Uses `web-push` with `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (e.g. `mailto:…`), all on the api.
  - A `PushSubscription` row per device: `{id, userId, endpoint unique, p256dh, auth, userAgent?, createdAt}`.
  - When a send returns 404 or 410, delete that subscription.
  - The web gets the public key from `GET /notifications/config` → `{vapidPublicKey: string|null, telegram: boolean}`.
  - Service worker `web/public/sw.js`:
    - on `push`, show a notification with `{title, body, url, icon:"/icon-192.png" or an existing icon}`;
    - `notificationclick` focuses or opens the url.
  - CSP: `worker-src 'self'`.
- **E-mail digest:** not in this part. The design shows the toggle, but it is rendered disabled with «Скоро».
- Missing env means the channel is unavailable. Its toggle is disabled with a short hint, and nothing breaks.

### Settings
- `NotificationSettings` (1:1 with User, created lazily with defaults):
  - `telegram Boolean @default(true)`, `push Boolean @default(true)`;
  - `streams Boolean @default(true)`, `news Boolean @default(true)`, `bigResults Boolean @default(true)`;
  - `quietFrom Int @default(0)` and `quietTo Int @default(540)` (minutes from midnight; from == to means no quiet hours);
  - `timezone String @default("Europe/Moscow")`, which the web sends from `Intl.DateTimeFormat().resolvedOptions().timeZone` on the first PATCH and whenever it differs;
  - `telegramBlockedAt DateTime?`.
- A channel only delivers when its toggle is on **and** it is usable: Telegram needs `telegramId` and a bot token; push needs at least one subscription and the VAPID keys.
- **Per-subscription bell:** the existing `Subscription.notify` gates streams and news per followed player, media or stream.
- **`bigResults`** is independent of the bell: «Даже если посты игрока выключены — только когда он в топ-3 или выиграл от $100 000». It applies to followed players only.

### Notification kinds and recipients
- **`STREAM_LIVE`:** a stream goes offline→live in streams-cron.
  - Recipients:
    - followers of that stream (`Subscription.streamId`), and
    - followers of the stream's player (`Stream.playerId` → `Subscription.playerId`),
    - in both cases with `notify = true` and settings `streams = true`.
  - Dedupe key `live:<streamId>:<startedAt ISO or lastLiveAt day>`, so a flapping stream doesn't notify twice in one session.
  - Also skip it when the stream was live within the previous 30 minutes, using `lastLiveAt` before the update.
  - Text: «🔴 {name} в эфире: {title}». The url is the stream page `/streams/<slug>`, or the player page when the stream has a player (check which page shows the live player today and use that).
- **`NEW_POST`:** the scanner picks posts with `published = true`, `notifiedAt IS NULL` and `createdAt` ≥ now − 6 h.
  - Recipients: followers of any of the post's players, or of its media source (`Subscription.mediaSourceId` — check the field names), with `notify = true` and `news = true`. A user who follows two of the post's players gets one notification.
  - Afterwards set `Post.notifiedAt = now`.
  - Text: the post's title (RU or EN per the user's locale — see below), url `/posts/<slug>`.
  - Posts older than 6 h without `notifiedAt` are marked notified without sending.
- **`BIG_RESULT`:** the scanner picks `PlayerResult` rows with `notifiedAt IS NULL`, created in the last 24 h, with an event date within the last 14 days, and `place <= 3` or prize ≥ 100 000 USD. Check the real column names: prize and currency, and whether `createdAt` exists. If it does not, add `createdAt @default(now())` in the migration.
  - Recipients: followers of that player with `bigResults = true`; the bell is ignored.
  - Text: «🏆 {player}: {place} место в {event} — {prize}».
  - Every scanned row gets `notifiedAt`, whether it qualified or not.
- **Backfill in the migration:**
  - `UPDATE "Post" SET "notifiedAt" = now()`;
  - `UPDATE "PlayerResult" SET "notifiedAt" = now()`.
  - Nothing old is ever sent.

### Outbox and dispatch
- `Notification`:
  - `{id, userId, kind enum, dedupeKey, title, body?, url, createdAt, sendAfter DateTime, sentAt DateTime?, attempts Int @default(0), channels String[] (filled on send: which channels succeeded)}`;
  - `@@unique([userId, dedupeKey])` (enqueue with `createMany skipDuplicates`), `@@index([sentAt, sendAfter])`.
- **Quiet hours:** at enqueue time, if the user's local time is inside [quietFrom, quietTo) (with wrap past midnight), `sendAfter` = the next quietTo in their timezone; otherwise now. Use `Intl.DateTimeFormat` with `timeZone` to get the local minutes; no new dependency.
- **Dispatcher** `jobs/notify-cron.ts`, every 60 s (structure like `streams-cron`, started and stopped in `index.ts`):
  1. Run the scanners.
  2. Take up to 200 due rows (`sentAt IS NULL AND sendAfter <= now AND attempts < 5`).
  3. Load each user's settings and channels and send.
  4. A row with at least one channel success, or no usable channel at all, gets `sentAt = now`. A row where every attempt failed gets `attempts += 1`, `sendAfter = now + 5 min`.
  - Skip a STREAM_LIVE row older than 2 h: mark it sent with no channels, because a stale «в эфире» is useless.
  - It runs only when at least one channel is configured; otherwise the scanners still mark `notifiedAt` so nothing piles up.
  - Rows older than 30 days are deleted daily (an `id` cursor is enough; a simple `deleteMany` with `createdAt < now − 30d` once per hour is fine).
- **Locale:**
  - Add `User.locale String @default("ru")`. The web sends it with the settings PATCH and when push is subscribed (`"ru" | "en"`).
  - Texts are built in the API from a small dictionary `lib/notify/texts.ts`.
  - The url is prefixed `/en` for en.
  - Absolute urls use `FRONTEND_URL`: the first value if it is comma-separated (check how FRONTEND_URL is used and parsed in the api).

### API
- `GET /notifications/config` (public) → `{vapidPublicKey, telegram}`.
- `GET /me/notifications` →
  ```
  {settings: {telegram, push, streams, news, bigResults, quietFrom, quietTo, timezone},
   channels: {telegram: {available, linked, blocked}, push: {available, devices: number}},
   streams: FollowItem-like list of followed streams/players with a live channel ({id: subscriptionId, name, image, notify, kind}),
   news: followed players/media ({id: subscriptionId, …, notify})}
  ```
  - Reuse `lib/follows.ts` and its contract types where possible.
  - Streams = stream-channel subscriptions plus player subscriptions whose player has at least one active stream.
  - News = player and media subscriptions.
  - Counts come from the list lengths; the web shows the first 4 of each.
- `PATCH /me/notifications` — a partial of the settings (zod: times 0..1439, timezone validated by `Intl.DateTimeFormat(undefined,{timeZone})` not throwing, locale) → the same DTO.
  - Turning `telegram` on clears `telegramBlockedAt`.
- `POST /me/push-subscriptions {endpoint, keys:{p256dh, auth}}` upserts by endpoint and moves it to this user.
- `DELETE /me/push-subscriptions {endpoint}`.
- `POST /me/notifications/test` sends a test notification to every usable channel now («Тестовое уведомление PokerLife»), at most once per minute per user, and returns per-channel results. This lets the owner check prod right after setting the env.
- The per-subscription bell keeps using the existing `PATCH /subscriptions/:id {notify}`.

### Web
- `widgets/notification-settings` renders the card per the design, in the right column of `ProfileSettings`, which already has the grid:
  - Header «Уведомления» / «Куда присылать». The quiet-hours line «Тихий режим 00:00–09:00 · изменить» opens two `<select>`s with 30-min steps and a «Выкл» option.
  - Three channel tiles:
    - «В браузере» — «Push на этом устройстве». Turning it on asks `Notification.requestPermission()`, registers `/sw.js`, subscribes with the VAPID key and POSTs. Turning it off unsubscribes this device and DELETEs. The tile reflects this device's state. A denied permission shows a hint.
    - «В Telegram» — «Бот @<username>». The API config can return the bot username via `getMe` cached on the api, or simply «Бот PokerLife». If Telegram is not linked, the tile shows «Привяжите Telegram» linking to the Accounts card.
    - «На почту» — «Дайджест раз в день», disabled, chip «Скоро».
  - Two columns:
    - «Стримы — Когда стример выходит в эфир», block toggle plus up to 4 rows with per-subscription toggles and «Все стримеры · N» → `/me/subscriptions`;
    - «Новости — Новые посты тех, на кого подписан», same structure, «Все подписки · N».
    - Rows show the avatar, name and a meta line (kind · live now / last live); reuse `entities/follow` pieces where sensible.
  - The bottom row is the `bigResults` toggle with the design's text.
  - Toggles are optimistic, with rollback on error.
  - Mobile: one column, as in the design's mobile frame.
- `features/notification-settings` (hooks: `useNotificationSettings`, `usePatchNotifications`, `usePushDevice`) — follow the FSD and eslint rules: slices only through index.ts, no same-layer imports, named props types, ≤200 lines per tsx.
- `web/public/sw.js`, plus `worker-src 'self'` in the CSP.
- Texts are in ru.json and en.json.

### Env (document in `.env.example` and `ops/DEPLOY.md`)
- **api:** `TELEGRAM_BOT_TOKEN` (already there) and `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
  - Generate the keys once with `npx web-push generate-vapid-keys`.
  - The web needs nothing new.

## Tasks
1. Schema + migration `20261216120000_notifications` (models, `Post.notifiedAt`, `PlayerResult.notifiedAt` (+ `createdAt` if missing), `User.locale`, backfill UPDATEs, indexes). Add the `web-push` dependency to api (`npm i web-push @types/web-push` in api/).
2. `lib/notify/quiet.ts` (local minutes in a timezone, the next quiet end) + `lib/notify/texts.ts` — pure, fully tested, including the midnight wrap and DST-safe computation through Intl.
3. `lib/notify/enqueue.ts` (recipients → settings filter → createMany skipDuplicates with sendAfter) + the three detectors: the stream-live hook in streams-cron, plus the post and result scanners. Tests per detector, including dedupe, the bell, block toggles and the backfill/age cut-offs.
4. Channels: `lib/notify/telegram.ts` (sendMessage, 403 handling) and `lib/notify/push.ts` (web-push, 404/410 cleanup), with injected fetch / webpush for tests. Then `jobs/notify-cron.ts` dispatcher + wiring into index.ts start/stop.
5. Routes: `/notifications/config`, `/me/notifications` GET/PATCH, `/me/push-subscriptions`, `/me/notifications/test`; contracts; `npm run contracts`.
6. Web: features hooks + sw.js + push device logic (helpers tested: urlBase64ToUint8Array, quiet-hours formatting).
7. Web: `widgets/notification-settings` card + wiring into ProfileSettings + texts + CSP + env docs.
8. Final checks: api vitest/tsc; web tsc/eslint/vitest; browser check on local dev with generated VAPID keys passed on the command line (push works on localhost), Telegram with a dummy token (the tile states only).
