# My Profile 3 — tab «Подписки» — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tab «Подписки» on `/me/subscriptions`. It has filter chips (Все / Игроки / Стримеры / Медиа, with counts on desktop), a search over the user's follows, and a grid of follow cards (avatar with a live ring, a kind line, the name, a meta line, the «Подписан» pill and a bell). The grid shows the first 10 on desktop and the first 6 on mobile, then «Показать ещё N». Below it is «Вам может понравиться» with up to 5 suggestions. Users can now follow stream channels that have no player («стримеры»). The bell is stored per subscription, so that part 5 (notifications) can read it.

**Architecture:** Part 3 of 5 — roadmap `docs/superpowers/plans/2026-12-12-my-profile-roadmap.md`. It builds on parts 1 and 2 (`/me` layout, `ME_TABS` with `count` badges, `GET /me/counts`, `routes/me-activity.ts` mounted inside `routes/me.ts`). Design: Doop canvas «PokerLife — Redesign», frames «Мой профиль — подписки» (desktop 1280 and mobile 390).
- **API:** the `Subscription` model gets `streamId`, `notify` and `createdAt`; the `Stream` model gets `lastLiveAt`, which the streams checker sets. `POST /subscriptions` accepts `{streamId}` and `PATCH /subscriptions/:id` accepts `{notify}`. The pure lib `api/src/lib/follows.ts` builds the cards, their order and the suggestions. A new router `api/src/routes/me-subscriptions.ts` (`GET /me/subscriptions`) is mounted in `me.ts` like `me-activity`. `GET /me/counts` gains `subscriptions`.
- **Web (FSD):**
  - `features/subscribe` gains `streamId` targets, the `["me","subscriptions"]` query + bell mutation, `FollowButton`, `NotifyBell` and `SubscribeStreamButton`.
  - A new entity `entities/follow` holds the card and its text lib.
  - The widget `widgets/my-subscriptions` holds the filters, grid and suggestions.
  - The route is `app/[locale]/me/subscriptions`, and the stream page gets a subscribe button for channels without a player.

**Tech Stack:** Express 5 + Prisma 7, zod contracts → `web/src/types/contracts.d.ts`, vitest + `api/test/fakePrisma.ts`; Next.js 16 App Router, TanStack Query, next-intl, Tailwind v4.

**Decisions (keep them):**
1. **Streamers = Stream channels without a player.**
   - `Subscription.streamId String?` (relation to `Stream`, `onDelete: Cascade`, `@@unique([userId, streamId])`).
   - `POST /subscriptions` takes exactly one of `playerId | mediaSourceId | streamId`.
   - A stream with a `playerId` is followed through its player: POST with such a `streamId` → 400 `use_player` (the web never sends it).
   - Stream page: a stream with a player keeps `SubscribePlayerButton` (sidebar player card). A stream without a player gets `SubscribeStreamButton` in its channel tile.
   - Tournament channels without a player are followable too, and show as «Стример · Twitch» (rare; refine later if needed).
2. **Bell = `Subscription.notify Boolean @default(true)`.**
   - `PATCH /subscriptions/:id {notify: boolean}` works on own subscriptions only (404 otherwise; `updateMany` with `userId` in the filter).
   - It sends nothing yet; part 5 reads it. The UI flips it optimistically in the `["me","subscriptions"]` cache and rolls back on error.
   - When the bell is off, the card's meta line says «Уведомления выключены».
3. **One endpoint for the tab: `GET /me/subscriptions` → `{ items: FollowItem[], suggestions: FollowItem[] }`** (contract `api/src/contracts/follows.ts`).
   - **Names:** `FollowItem` carries `nameEn` + `nameRu` and the web picks one with `localName()` from `@/lib/derive`. This is the same as `/players` and the stream endpoints (no endpoint switches player names by `?locale=`). The response is the same in both locales, so there is one cache key. For streamers and media, `nameEn` is the channel or source name and `nameRu` is null.
   - **Links:** `href` is `/players/<slug>` or `/streams/<slug>`. A media item gets its external `https://t.me/<tg>` or `https://x.com/<handle>` (the site has no media pages), or null.
   - **Order:** live first, then the newest subscription (`Subscription.createdAt` is new; existing rows get the migration time).
   - **Mounting:** the router sits inside `me.ts` like `me-activity` (one `requireAuth`).
   - **Counts:** `GET /me/counts` gains `subscriptions` (all rows of the user), and the «Подписки» tab shows it as its badge.
4. **Suggestions (no ML):**
   - Up to 5 targets the user does not follow, in this order:
     1. Live channels (checker-confirmed, most viewers first; a live channel of a player suggests the **player**).
     2. Active players by follower count (`orderBy subscriptions._count`, then `totalLive`).
     3. Active media by follower count.
   - No more than 3 of one kind; no duplicates.
   - A user with no subscriptions gets the same list, and the subheading changes to «Популярное на PokerLife».
   - Cost: 3 small queries (live ≤10, players ≤5, media ≤5), then one `post.groupBy` per kind for `lastPostAt` (shared with the items).
5. **«Был в эфире N назад»:** `Stream` has no time of the last live session. `startedAt` is cleared when the channel goes offline, and `lastChecked` is bumped on every check, live or not. So add `Stream.lastLiveAt DateTime?`. The checker's `liveData()` (`api/src/jobs/streams-cron.ts`) writes `lastLiveAt: now` in its live branch, and the offline branch leaves it alone. This is a one-line change with a test. The player profile contract (`playerStreamSchema`) gains the column, because that route returns full stream rows.
6. **Filtering, search and «Показать ещё» run on the client over `items`.** Search matches `nameEn` or `nameRu`, ignoring case, with ё = е. Chip counts come from all items (not the search result). The «first 6 / first 10» limit is CSS (`hidden lg:flex`), not JS, so SSR and hydration match. «Показать ещё N» shows the hidden count for the current breakpoint, and the expanded state resets when the filter or query changes.
7. **FSD:**
   - `FollowCard` is presentational and lives in `entities/follow/ui` (no features inside). Its buttons come through an `actions` slot.
   - `FollowButton` («Подписан» / «Подписаться»), `NotifyBell` and `SubscribeStreamButton` live in `features/subscribe`. So do `useMyFollows` and `useToggleNotify`, because they share the `["me","subscriptions"]` cache key and helpers with the subscribe mutations.
   - `widgets/my-subscriptions` composes them.
   - After subscribe, unsubscribe or a bell change, the `["me","subscriptions"]` and `["me","counts"]` queries are invalidated. Nothing invalidates the whole `["me"]` prefix on subscribe today.
8. **Meta-line text** comes from a pure lib (`entities/follow/lib/follow-text.ts`, unit-tested) that returns i18n keys and values.
   - **Prize:** `formatMoney(totalLive, "USD", locale, true)` — the same compact «$1.8M» as player tiles and the stream page (the design's «$1,8M» is the RU decimal comma; we keep the site's one format).
   - **Relative time:** «сегодня / вчера / N дней назад» counts calendar days in `TIME_ZONE` (Europe/Moscow), measured from `useNow()` (`@/shared/lib`; `null` before mount → no relative part, per `web/src/i18n/request.ts`). Activity older than 30 days is left out.
   - **Media:** the line says «Пост вчера» (newest post), not «2 поста вчера» — no per-day counts.
   - **Capital letter:** the card capitalises the first letter of the joined line.
9. **States:**
   - While `isPending`: skeleton cards (10, CSS-limited like the grid), not the empty state.
   - No subscriptions: «Вы пока ни на кого не подписаны.» + «Найти игроков →» (`/players`); suggestions still show.
   - A search with no hits: «Ничего не нашлось.»
   - A failed load: «Не удалось загрузить подписки.»
10. **Unsubscribing from a card:** the pill turns into «Подписаться» at once (the existing optimistic `["subscriptions"]` cache). The card disappears when `["me","subscriptions"]` refetches right after. `FollowButton` is disabled until `["subscriptions"]` has loaded, so a click can't send a duplicate POST (409).
11. **Texts:** RU + EN for everything under `me.subscriptions.*` (`me.tabs.subscriptions` already exists in both). They are inserted as text lines, never re-serialized.
12. **Layout:** long names truncate; no horizontal scroll at 390px (2-column grid of `minmax(0,1fr)`, `min-w-0` cards, the chip row scrolls inside itself).
13. **Known side effect:** the feed's «Подписки» chip count (`feed-filters.tsx`) counts all subscriptions, including stream ones, which have no posts. This is accepted; the feed itself ignores `streamId`.

---

## Working directory and conventions

- Worktree `$WT=/Users/aleks/Documents/PokerLife-me2`, branch `feat/my-profile-3` (from `main`, which has parts 1–2). `api/node_modules` and `web/node_modules` are symlinks to the main checkout: **never stage them**. Never touch `.env*`.
- Stage files by name; end commits with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never push to `main`.
- **Tests and checks:**
  - API: `cd $WT/api && npx vitest run <file>`.
  - Web: `cd $WT/web && npx vitest run <file>`, `npx eslint <paths>`, `npx tsc --noEmit`. Run `rm -rf .next` before `tsc` if a dev server ran, because its generated types break tsc.
- **Contracts:** after any change in `api/src/contracts/*`, run `cd $WT/api && npm run contracts` and commit `web/src/types/contracts.d.ts`.
- **FSD** (`web/AGENTS.md`, `web/eslint.config.mjs`), layers `shared → entities → features → widgets → app`:
  - Slices are reached through `index.ts` only, and slices of one layer don't import each other.
  - Components are arrow functions with a named props `type` (`type`, not `interface`; no inline type literal in the signature).
  - A `.tsx` file stays under 200 lines.
  - The legacy `src/components`, `src/hooks`, `src/lib` (and `src/i18n`) may be imported from any layer.
- **Local dev:**
  - Postgres is the shared dev DB in docker `pokerlife_postgres_dev`. A migration applied here is seen by the main checkout too; extra columns are harmless to it.
  - `prisma migrate dev` needs a TTY, so write the migration SQL by hand in `api/prisma/migrations/<timestamp>_<name>/migration.sql`, then run `npx prisma migrate deploy && npx prisma generate`.
  - Port 4000 is taken by the main checkout's API. Run the worktree API with `cd $WT/api && PORT=4001 npm run dev`. Run web with `cd $WT/web && NEXT_PUBLIC_API_URL=http://localhost:4001 npx next dev --webpack -p 3000` (Turbopack refuses the symlinked `node_modules`).
  - Chrome's viewport can't shrink below desktop width. For a 390px check:
    1. Temporarily add `'self'` to `frame-src` in `web/next.config.ts`.
    2. On any page of `localhost:3000`, run in the console `document.body.innerHTML = '<iframe src="/me/subscriptions" style="width:390px;height:844px;border:0"></iframe>'`.
    3. When done, run `git checkout web/next.config.ts`.

## File structure

**API**
- Modify `api/prisma/schema.prisma` (Subscription: `streamId`, `notify`, `createdAt`, relation `stream`; Stream: `lastLiveAt`, `subscriptions`). Migration `follows`.
- Modify `api/src/jobs/streams-cron.ts` (+ test) — `liveData()` sets `lastLiveAt`.
- Modify `api/src/contracts/players.ts`, `api/test/contractFixtures.ts` — `lastLiveAt` on profile streams.
- Modify `api/src/contracts/streams.ts`, `api/src/routes/streams.ts`, `api/src/contracts/contracts.test.ts` — `id` on `GET /streams/:slug`.
- Modify `api/src/routes/subscriptions.ts`, `api/src/routes/userInput.test.ts` — `streamId`, `PATCH`.
- Create `api/src/lib/follows.ts` (+ test) — cards, order, suggestions.
- Create `api/src/contracts/follows.ts`; modify `api/src/contracts/index.ts`, `api/src/contracts/activity.ts` (`myCountsSchema.subscriptions`).
- Create `api/src/routes/me-subscriptions.ts` (+ test); modify `api/src/routes/me.ts` (mount), `api/src/routes/me-activity.ts` + test (`/counts`).

**Web**
- `web/src/types/api.ts` — new contract exports; `Subscription` gets `streamId`, `notify`, `createdAt`.
- `web/messages/ru.json`, `web/messages/en.json` — `me.subscriptions`.
- `web/src/features/subscribe/`:
  - model: `model/cache.ts` (+ test), `model/use-subscriptions.ts`, `model/use-subscription.ts`, new `model/use-my-follows.ts`, `model/use-toggle-notify.ts`;
  - lib: new `lib/follow-target.ts` (+ test);
  - ui: new `ui/follow-button.tsx`, `ui/notify-bell.tsx`, `ui/subscribe-stream-button.tsx`;
  - `index.ts`.
- `web/src/app/[locale]/streams/[slug]/stream-view.tsx` — `SubscribeStreamButton`.
- `web/src/entities/follow/` — `lib/follow-text.ts` (+ test), `ui/follow-card.tsx`, `ui/follow-card-skeleton.tsx`, `index.ts`.
- `web/src/widgets/my-subscriptions/` — `lib/filter.ts` (+ test), `ui/filter-bar.tsx`, `ui/follow-grid.tsx`, `ui/suggestions.tsx`, `ui/my-subscriptions.tsx`, `index.ts`.
- `web/src/widgets/me-tabs/lib/tabs.ts` (+ test); `web/src/app/[locale]/me/subscriptions/page.tsx`.

---

### Task 1: Schema — `Subscription.streamId / notify / createdAt`, `Stream.lastLiveAt`

**Files:**
- Modify: `api/prisma/schema.prisma`
- Create: `api/prisma/migrations/20261214120000_follows/migration.sql`

- [ ] **Step 1: Edit the schema.** Replace `model Subscription` with:

```prisma
model Subscription {
  id            String       @id @default(cuid())
  userId        String
  playerId      String?
  mediaSourceId String?
  /// A Twitch/YouTube channel WITHOUT a player (a player's channel is followed through the player; POST → 400 use_player).
  streamId      String?
  /// The bell on the «Подписки» tab: notify about this target (read by the notifications sender, my-profile part 5).
  notify        Boolean      @default(true)
  createdAt     DateTime     @default(now())
  user          User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  player        Player?      @relation(fields: [playerId], references: [id], onDelete: Cascade)
  mediaSource   MediaSource? @relation(fields: [mediaSourceId], references: [id], onDelete: Cascade)
  stream        Stream?      @relation(fields: [streamId], references: [id], onDelete: Cascade)

  @@unique([userId, playerId])
  @@unique([userId, mediaSourceId])
  @@unique([userId, streamId])
}
```

In `model Stream`, after `lastChecked  DateTime?` add:

```prisma
  /// When the checker last saw the channel live (kept after it goes offline: «Был в эфире 3 дня назад»)
  lastLiveAt   DateTime?
  subscriptions Subscription[]
```

(Run `npx prisma format` afterwards if the column alignment bothers you; it is cosmetic.)

- [ ] **Step 2: Migration** (hand-written; `prisma migrate dev` needs a TTY). The newest folder is `20261213120000_referrals`, so this one is `20261214120000_follows`:

```sql
-- AlterTable
ALTER TABLE "Stream" ADD COLUMN "lastLiveAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "notify" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "streamId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_userId_streamId_key" ON "Subscription"("userId", "streamId");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_streamId_fkey" FOREIGN KEY ("streamId") REFERENCES "Stream"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

Then: `cd $WT/api && npx prisma migrate deploy && npx prisma generate && npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`.
Expected: the diff prints an empty migration (`-- This is an empty migration.`). If the flags differ in this Prisma version, run `npx prisma migrate diff --help` and use the equivalent "database vs schema" form. If the diff shows anything, the SQL above differs from what Prisma wants: copy Prisma's statements into `migration.sql` instead, reset that one migration (`DELETE FROM "_prisma_migrations" WHERE migration_name = '20261214120000_follows'` + drop what it added) and deploy again.

- [ ] **Step 3:** `cd $WT/api && npx tsc --noEmit && npx vitest run` — Expected: clean, all pass.

- [ ] **Step 4: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/20261214120000_follows
git commit -m "api(follows): Subscription.streamId, notify, createdAt; Stream.lastLiveAt"
```

---

### Task 2: The checker remembers the last live time

**Files:**
- Modify: `api/src/jobs/streams-cron.ts`, `api/src/jobs/streams-cron.test.ts`
- Modify: `api/src/contracts/players.ts`, `api/test/contractFixtures.ts`

- [ ] **Step 1: Failing test.** In `api/src/jobs/streams-cron.test.ts`, replace the `describe("liveData", …)` block with:

```ts
describe("liveData", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  it("offline clears videoId, viewers and startedAt but keeps title/thumbnail and the last live time", () => {
    expect(liveData(null, now)).toEqual({ isLive: false, videoId: null, viewerCount: null, startedAt: null, lastChecked: now });
    expect(liveData(null, now)).not.toHaveProperty("lastLiveAt");
  });
  it("live writes every field and the last live time", () => {
    const live = { title: "T", viewerCount: 5, thumbnailUrl: "x", videoId: "v", startedAt: now };
    expect(liveData(live, now)).toEqual({ isLive: true, ...live, lastChecked: now, lastLiveAt: now });
  });
});
```

- [ ] **Step 2:** `cd $WT/api && npx vitest run src/jobs/streams-cron.test.ts` — Expected: FAIL («live writes every field…»: `lastLiveAt` missing).

- [ ] **Step 3: Implement.** In `api/src/jobs/streams-cron.ts` replace `liveData`:

```ts
/**
 * Row update for one stream: live → all live fields + lastLiveAt; offline → clear videoId/viewers/startedAt
 * (title/thumbnail and lastLiveAt stay as last seen: «Был в эфире 3 дня назад» on the «Подписки» tab).
 */
export function liveData(live: LiveInfo | null, now: Date) {
  if (!live) return { isLive: false, videoId: null, viewerCount: null, startedAt: null, lastChecked: now };
  return { isLive: true, ...live, lastChecked: now, lastLiveAt: now };
}
```

- [ ] **Step 4:** run the test — PASS. Then `npx vitest run` — the contract test `GET /players/:slug` may still pass (the fixture has no `lastLiveAt`), but the real profile response now carries it. So fix the contract:

In `api/src/contracts/players.ts`, inside `playerStreamSchema` after `startedAt: nullableDate,`:

```ts
  lastLiveAt: nullableDate.describe("When the checker last saw the channel live (kept after it goes offline)"),
```

In `api/test/contractFixtures.ts`, `streamRow()`: after `lastChecked: new Date(),` add `lastLiveAt: null,`.

- [ ] **Step 5:** `cd $WT/api && npm run contracts && npx vitest run && npx tsc --noEmit` — all PASS (`contracts.test.ts` checks that `web/src/types/contracts.d.ts` is fresh).

- [ ] **Step 6: Commit**

```bash
git add api/src/jobs/streams-cron.ts api/src/jobs/streams-cron.test.ts api/src/contracts/players.ts api/test/contractFixtures.ts web/src/types/contracts.d.ts
git commit -m "api(streams): чекер запоминает lastLiveAt"
```

---

### Task 3: `GET /streams/:slug` returns the stream `id`

The stream page needs the id to subscribe to a channel without a player. Only the detail gets it; list items are unchanged.

**Files:**
- Modify: `api/src/contracts/streams.ts`, `api/src/routes/streams.ts`, `api/src/contracts/contracts.test.ts`

- [ ] **Step 1: Failing test.** In `api/src/contracts/contracts.test.ts`, test `"GET /streams/:slug linked to a player"`, after `expectContract(streamDetailSchema, body);` add:

```ts
    expect(body.id).toBe("s1");
```

- [ ] **Step 2:** `cd $WT/api && npx vitest run src/contracts/contracts.test.ts` — FAIL (`body.id` undefined).

- [ ] **Step 3: Implement.** `api/src/contracts/streams.ts`:

```ts
/** GET /streams/:slug — the stream page. */
export const streamDetailSchema = streamSchema.extend({
  id: z.string().describe("Stream id: POST /subscriptions {streamId} follows a channel without a player"),
  related: streamRelatedSchema.nullable(),
  posts: z.array(postSummarySchema).describe("Latest posts of the series/player (≤3)"),
  alsoLive: z.array(streamSchema).describe("Other live streams (≤4), list order"),
});
```

`api/src/routes/streams.ts`, in `GET /:slug`: change the select to `select: { ...publicStreamSelect, id: true, active: true, playerId: true, festivalId: true },` (the destructuring below keeps `id` in `row`, so `toPublicStream` returns it).

- [ ] **Step 4:** `cd $WT/api && npm run contracts && npx vitest run && npx tsc --noEmit` — PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/contracts/streams.ts api/src/routes/streams.ts api/src/contracts/contracts.test.ts web/src/types/contracts.d.ts
git commit -m "api(streams): id в GET /streams/:slug (подписка на канал)"
```

---

### Task 4: `POST /subscriptions {streamId}` and `PATCH /subscriptions/:id {notify}`

**Files:**
- Modify: `api/src/routes/subscriptions.ts`, `api/src/routes/userInput.test.ts`

- [ ] **Step 1: Failing tests.** In `api/src/routes/userInput.test.ts` replace the whole `describe("POST /subscriptions", …)` block with:

```ts
describe("POST /subscriptions", () => {
  const streams: Record<string, unknown> = { st1: { id: "st1", playerId: null }, st2: { id: "st2", playerId: "pl1" } };
  const db = {
    ...user,
    "player.findUnique": { id: "pl1" },
    "mediaSource.findUnique": null,
    "stream.findUnique": (a: { where: { id: string } }) => streams[a.where.id] ?? null,
    "subscription.create": { id: "s1" },
  };

  it.each([
    ["no body", undefined],
    ["empty object", "{}"],
    ["both ids", JSON.stringify({ playerId: "pl1", mediaSourceId: "m1" })],
    ["player + stream", JSON.stringify({ playerId: "pl1", streamId: "st1" })],
    ["a non-string id", JSON.stringify({ playerId: 5 })],
    ["an array id", JSON.stringify({ playerId: ["pl1"] })],
    ["an empty id", JSON.stringify({ playerId: "" })],
    ["a null stream id", JSON.stringify({ streamId: null })],
  ])("%s → 400", async (_name, body) => {
    const r = await call(db, "/subscriptions", { method: "POST", body });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });

  it("an unknown id → 404 (not a foreign-key 409)", async () => {
    const r = await call(db, "/subscriptions", { method: "POST", body: JSON.stringify({ mediaSourceId: "nope" }) });
    expect(r.status).toBe(404);
    const s = await call(db, "/subscriptions", { method: "POST", body: JSON.stringify({ streamId: "nope" }) });
    expect(s.status).toBe(404);
  });

  it("a known player → 201", async () => {
    const r = await call(db, "/subscriptions", { method: "POST", body: JSON.stringify({ playerId: "pl1" }) });
    expect(r.status).toBe(201);
  });

  it("a channel without a player → 201 with streamId", async () => {
    let data: unknown;
    const r = await call(
      { ...db, "subscription.create": (a: { data: unknown }) => { data = a.data; return { id: "s2" }; } },
      "/subscriptions",
      { method: "POST", body: JSON.stringify({ streamId: "st1" }) },
    );
    expect(r.status).toBe(201);
    expect(data).toEqual({ userId: "u1", streamId: "st1" });
  });

  it("a player's channel → 400 use_player (the player is followed instead)", async () => {
    const r = await call(db, "/subscriptions", { method: "POST", body: JSON.stringify({ streamId: "st2" }) });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("use_player");
  });
});

describe("PATCH /subscriptions/:id", () => {
  it("switches the bell of my own subscription", async () => {
    let args: unknown;
    const r = await call(
      { ...user, "subscription.updateMany": (a: unknown) => { args = a; return { count: 1 }; } },
      "/subscriptions/s1",
      { method: "PATCH", body: JSON.stringify({ notify: false }) },
    );
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ id: "s1", notify: false });
    expect(args).toEqual({ where: { id: "s1", userId: "u1" }, data: { notify: false } });
  });

  it("someone else's or an unknown subscription → 404", async () => {
    const r = await call(
      { ...user, "subscription.updateMany": { count: 0 } },
      "/subscriptions/s9",
      { method: "PATCH", body: JSON.stringify({ notify: true }) },
    );
    expect(r.status).toBe(404);
  });

  it.each([
    ["no body", undefined],
    ["a string", JSON.stringify({ notify: "no" })],
    ["another key", JSON.stringify({ mute: true })],
  ])("%s → 400", async (_name, body) => {
    const r = await call({ ...user, "subscription.updateMany": { count: 1 } }, "/subscriptions/s1", { method: "PATCH", body });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });
});
```

- [ ] **Step 2:** `cd $WT/api && npx vitest run src/routes/userInput.test.ts` — FAIL (stream cases 400/201 mismatches, PATCH 404s).

- [ ] **Step 3: Implement.** Replace `api/src/routes/subscriptions.ts` with:

```ts
// api/src/routes/subscriptions.ts — follow a player, a media source or a stream channel without a player; the bell.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";

const router = Router();

type Target = { playerId: string } | { mediaSourceId: string } | { streamId: string };
const TARGET_KEYS = ["playerId", "mediaSourceId", "streamId"] as const;

/** Exactly one of playerId | mediaSourceId | streamId, a non-empty string; null for anything else. */
function parseTarget(body: unknown): Target | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const given = TARGET_KEYS.filter((k) => b[k] !== undefined);
  if (given.length !== 1) return null;
  const key = given[0];
  const value = b[key];
  if (typeof value !== "string" || value.length === 0) return null;
  return { [key]: value } as Target;
}

// GET /subscriptions — list current user's subscriptions (every column: streamId, notify, createdAt included)
router.get("/", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const subs = await prisma.subscription.findMany({
    where: { userId: req.userId! },
    include: {
      player: { select: { id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true } },
      mediaSource: { select: { id: true, slug: true, name: true, avatarUrl: true } },
    },
  });
  res.json(subs);
}));

// POST /subscriptions { playerId } | { mediaSourceId } | { streamId } — subscribe to exactly one target
router.post("/", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const target = parseTarget(req.body);
  if (!target) {
    sendError(res, 400, "invalid_body", "exactly one of playerId, mediaSourceId or streamId (a non-empty string) required");
    return;
  }

  if ("streamId" in target) {
    const stream = await prisma.stream.findUnique({ where: { id: target.streamId }, select: { id: true, playerId: true } });
    if (!stream) {
      sendError(res, 404, "not_found", "Stream not found");
      return;
    }
    // a player's channel is followed through the player (one card, one bell)
    if (stream.playerId) {
      sendError(res, 400, "use_player", "This channel belongs to a player: subscribe to the player");
      return;
    }
  } else {
    const exists = "playerId" in target
      ? await prisma.player.findUnique({ where: { id: target.playerId }, select: { id: true } })
      : await prisma.mediaSource.findUnique({ where: { id: target.mediaSourceId }, select: { id: true } });
    if (!exists) {
      sendError(res, 404, "not_found", "playerId" in target ? "Player not found" : "Media source not found");
      return;
    }
  }

  const sub = await prisma.subscription.create({ data: { userId: req.userId!, ...target } });
  res.status(201).json(sub);
}));

const notifyBody = z.object({ notify: z.boolean() });

// PATCH /subscriptions/:id { notify } — the bell of one of my subscriptions
router.patch("/:id", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const parsed = notifyBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "notify: boolean");
    return;
  }
  const id = req.params.id as string;
  const { notify } = parsed.data;
  // userId in the filter: someone else's subscription reads as missing
  const { count } = await prisma.subscription.updateMany({ where: { id, userId: req.userId! }, data: { notify } });
  if (!count) {
    sendError(res, 404, "not_found", "Subscription not found");
    return;
  }
  res.json({ id, notify });
}));

// DELETE /subscriptions/:id — remove subscription
router.delete("/:id", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const sub = await prisma.subscription.findFirst({
    where: { id: req.params.id as string, userId: req.userId! },
  });

  if (!sub) {
    sendError(res, 404, "not_found", "Subscription not found");
    return;
  }

  await prisma.subscription.delete({ where: { id: sub.id } });
  res.json({ deleted: true });
}));

export default router;
```

(`{ [key]: value } as Target` — the computed key is one of the three literals, which TS can't narrow; the cast is safe because `parseTarget` checked both key and value.)

- [ ] **Step 4:** `cd $WT/api && npx vitest run && npx tsc --noEmit` — PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/routes/subscriptions.ts api/src/routes/userInput.test.ts
git commit -m "api(subscriptions): подписка на канал без игрока, колокольчик PATCH"
```

---

### Task 5: `lib/follows.ts` — cards, order, suggestions (pure)

**Files:**
- Create: `api/src/lib/follows.ts`, `api/src/lib/follows.test.ts`

- [ ] **Step 1: Failing test**

```ts
// api/src/lib/follows.test.ts
import { describe, it, expect } from "vitest";
import {
  liveOf, mediaHref, mediaTarget, pickSuggestions, playerTarget, sortFollows, streamTarget, withLastPosts,
  type FollowItem, type FollowKind, type FollowTarget, type LiveCols,
} from "./follows";

const now = new Date("2026-12-12T12:00:00Z");
const fresh = new Date("2026-12-12T11:58:00Z");
const stale = new Date("2026-12-12T11:00:00Z");
const cols = (o: Partial<LiveCols> = {}): LiveCols => ({
  platform: "TWITCH", isLive: false, lastChecked: null, viewerCount: null, lastLiveAt: null, ...o,
});
const media = { id: "ms1", slug: "pokernews", name: "PokerNews", avatarUrl: null, tgChannel: null, xHandle: null };
const target = (kind: FollowKind, targetId: string): FollowTarget => ({ ...mediaTarget({ ...media, id: targetId }), kind });

describe("liveOf", () => {
  it("live only when the checker confirmed it within 10 min", () => {
    expect(liveOf(cols({ isLive: true, lastChecked: fresh, viewerCount: 7 }), now)).toEqual({ viewers: 7 });
    expect(liveOf(cols({ isLive: true, lastChecked: stale, viewerCount: 7 }), now)).toBeNull();
    expect(liveOf(cols({ lastChecked: fresh }), now)).toBeNull();
  });
});

describe("targets", () => {
  const player = { id: "pl1", slug: "ivan", nameEn: "Ivan Petrov", nameRu: "Иван Петров", photoUrl: "p.jpg", totalLive: 1_800_000 };

  it("player: the most-watched live channel; otherwise the first channel's platform", () => {
    const live = playerTarget({
      ...player,
      streams: [
        cols({ platform: "YOUTUBE", isLive: true, lastChecked: fresh, viewerCount: 10 }),
        cols({ platform: "TWITCH", isLive: true, lastChecked: fresh, viewerCount: 50 }),
      ],
    }, now);
    expect(live).toEqual({
      kind: "PLAYER", targetId: "pl1", slug: "ivan", nameEn: "Ivan Petrov", nameRu: "Иван Петров", avatarUrl: "p.jpg",
      href: "/players/ivan", live: { viewers: 50 }, platform: "TWITCH", prizeTotal: 1_800_000,
      lastPostAt: null, lastLiveAt: null, hasStream: true,
    });
    expect(playerTarget({ ...player, streams: [cols({ platform: "YOUTUBE" })] }, now)).toMatchObject({ live: null, platform: "YOUTUBE", hasStream: true });
    expect(playerTarget({ ...player, streams: [] }, now)).toMatchObject({ live: null, platform: null, hasStream: false });
  });

  it("streamer: channel name, platform, last live time", () => {
    const s = streamTarget({ id: "st1", slug: "twitch-fox", channelName: "Fox", avatarUrl: null, ...cols({ lastLiveAt: new Date("2026-12-09T20:00:00Z") }) }, now);
    expect(s).toEqual({
      kind: "STREAMER", targetId: "st1", slug: "twitch-fox", nameEn: "Fox", nameRu: null, avatarUrl: null,
      href: "/streams/twitch-fox", live: null, platform: "TWITCH", prizeTotal: null,
      lastPostAt: null, lastLiveAt: "2026-12-09T20:00:00.000Z", hasStream: true,
    });
  });

  it("media: links to its Telegram channel, else X, else nowhere", () => {
    expect(mediaHref({ tgChannel: "pokernews", xHandle: "pn" })).toBe("https://t.me/pokernews");
    expect(mediaHref({ tgChannel: null, xHandle: "pn" })).toBe("https://x.com/pn");
    expect(mediaHref({ tgChannel: null, xHandle: null })).toBeNull();
    expect(mediaTarget({ ...media, tgChannel: "pokernews" })).toMatchObject({ kind: "MEDIA", nameEn: "PokerNews", href: "https://t.me/pokernews", hasStream: false });
  });
});

describe("sortFollows", () => {
  const item = (id: string, liveNow: boolean): FollowItem => ({ ...target("PLAYER", id), id, notify: true, live: liveNow ? { viewers: 1 } : null });
  it("live first, then the newest subscription", () => {
    const sorted = sortFollows([
      { item: item("a", false), createdAt: new Date("2026-12-01") },
      { item: item("b", true), createdAt: new Date("2026-11-01") },
      { item: item("c", false), createdAt: new Date("2026-12-05") },
    ]);
    expect(sorted.map((i) => i.id)).toEqual(["b", "c", "a"]);
  });
});

describe("pickSuggestions", () => {
  it("groups in order, no duplicates, ≤3 of a kind, 5 in all", () => {
    const picked = pickSuggestions([
      [target("STREAMER", "st1"), target("PLAYER", "pl1")],
      [target("PLAYER", "pl1"), target("PLAYER", "pl2"), target("PLAYER", "pl3"), target("PLAYER", "pl4")],
      [target("MEDIA", "ms1"), target("MEDIA", "ms2")],
    ]);
    expect(picked.map((t) => `${t.kind}:${t.targetId}`)).toEqual(["STREAMER:st1", "PLAYER:pl1", "PLAYER:pl2", "PLAYER:pl3", "MEDIA:ms1"]);
  });
  it("fewer when there is not enough", () => {
    expect(pickSuggestions([[], [target("PLAYER", "pl1")], []])).toHaveLength(1);
  });
});

describe("withLastPosts", () => {
  it("fills lastPostAt of players and media", () => {
    const byPlayer = new Map([["pl1", new Date("2026-12-12T09:00:00Z")]]);
    const byMedia = new Map([["ms1", new Date("2026-12-11T09:00:00Z")]]);
    expect(withLastPosts(target("PLAYER", "pl1"), byPlayer, byMedia).lastPostAt).toBe("2026-12-12T09:00:00.000Z");
    expect(withLastPosts(target("MEDIA", "ms1"), byPlayer, byMedia).lastPostAt).toBe("2026-12-11T09:00:00.000Z");
    expect(withLastPosts(target("STREAMER", "pl1"), byPlayer, byMedia).lastPostAt).toBeNull();
  });
});
```

- [ ] **Step 2:** `cd $WT/api && npx vitest run src/lib/follows.test.ts` — FAIL (module not found).

- [ ] **Step 3: Implement**

```ts
// api/src/lib/follows.ts — tab «Подписки» (GET /me/subscriptions): follow targets as cards, their order, suggestions.
import { isStaleLive } from "./streams";

export type FollowKind = "PLAYER" | "STREAMER" | "MEDIA";
export type StreamPlatform = "TWITCH" | "YOUTUBE";
export type Live = { viewers: number | null };

/** Live columns of a Stream row. */
export type LiveCols = {
  platform: StreamPlatform;
  isLive: boolean;
  lastChecked: Date | null;
  viewerCount: number | null;
  lastLiveAt: Date | null;
};
export type PlayerFace = {
  id: string; slug: string; nameEn: string; nameRu: string | null; photoUrl: string | null; totalLive: number | null;
  /** Active channels only. */
  streams: LiveCols[];
};
export type StreamFace = LiveCols & { id: string; slug: string; channelName: string; avatarUrl: string | null };
export type MediaFace = { id: string; slug: string; name: string; avatarUrl: string | null; tgChannel: string | null; xHandle: string | null };

/** A card without the subscription part (contracts/follows.ts → FollowItem). */
export type FollowTarget = {
  kind: FollowKind;
  targetId: string;
  slug: string;
  nameEn: string;
  nameRu: string | null;
  avatarUrl: string | null;
  href: string | null;
  live: Live | null;
  platform: StreamPlatform | null;
  prizeTotal: number | null;
  lastPostAt: string | null;
  lastLiveAt: string | null;
  hasStream: boolean;
};
export type FollowItem = FollowTarget & { id: string | null; notify: boolean };

/** Live now, with viewers; a flag the checker has not confirmed for 10 min reads as offline (lib/streams.ts). */
export const liveOf = (s: { isLive: boolean; lastChecked: Date | null; viewerCount: number | null }, now: Date): Live | null =>
  s.isLive && !isStaleLive(s, now) ? { viewers: s.viewerCount } : null;

export function playerTarget(p: PlayerFace, now: Date): FollowTarget {
  const best = p.streams
    .flatMap((s) => {
      const live = liveOf(s, now);
      return live ? [{ platform: s.platform, live }] : [];
    })
    .sort((a, b) => (b.live.viewers ?? 0) - (a.live.viewers ?? 0))[0];
  return {
    kind: "PLAYER",
    targetId: p.id,
    slug: p.slug,
    nameEn: p.nameEn,
    nameRu: p.nameRu,
    avatarUrl: p.photoUrl,
    href: `/players/${p.slug}`,
    live: best?.live ?? null,
    platform: best?.platform ?? p.streams[0]?.platform ?? null,
    prizeTotal: p.totalLive,
    lastPostAt: null,
    lastLiveAt: null,
    hasStream: p.streams.length > 0,
  };
}

export function streamTarget(s: StreamFace, now: Date): FollowTarget {
  return {
    kind: "STREAMER",
    targetId: s.id,
    slug: s.slug,
    nameEn: s.channelName,
    nameRu: null,
    avatarUrl: s.avatarUrl,
    href: `/streams/${s.slug}`,
    live: liveOf(s, now),
    platform: s.platform,
    prizeTotal: null,
    lastPostAt: null,
    lastLiveAt: s.lastLiveAt?.toISOString() ?? null,
    hasStream: true,
  };
}

/** The site has no media pages: the card opens the source's Telegram channel, else its X account. */
export const mediaHref = (m: Pick<MediaFace, "tgChannel" | "xHandle">): string | null =>
  m.tgChannel ? `https://t.me/${m.tgChannel}` : m.xHandle ? `https://x.com/${m.xHandle}` : null;

export function mediaTarget(m: MediaFace): FollowTarget {
  return {
    kind: "MEDIA",
    targetId: m.id,
    slug: m.slug,
    nameEn: m.name,
    nameRu: null,
    avatarUrl: m.avatarUrl,
    href: mediaHref(m),
    live: null,
    platform: null,
    prizeTotal: null,
    lastPostAt: null,
    lastLiveAt: null,
    hasStream: false,
  };
}

/** Live first, then the newest subscription first. */
export const sortFollows = (rows: { item: FollowItem; createdAt: Date }[]): FollowItem[] =>
  [...rows]
    .sort((a, b) => Number(!!b.item.live) - Number(!!a.item.live) || b.createdAt.getTime() - a.createdAt.getTime())
    .map((r) => r.item);

export const SUGGESTIONS_MAX = 5;
export const SUGGESTIONS_PER_KIND = 3;

/** Candidate groups in priority order (live, players, media) → no duplicates, ≤ perKind of a kind, ≤ max in all. */
export function pickSuggestions(groups: FollowTarget[][], max = SUGGESTIONS_MAX, perKind = SUGGESTIONS_PER_KIND): FollowTarget[] {
  const out: FollowTarget[] = [];
  const seen = new Set<string>();
  const ofKind = new Map<FollowKind, number>();
  for (const t of groups.flat()) {
    if (out.length >= max) break;
    const key = `${t.kind}:${t.targetId}`;
    const n = ofKind.get(t.kind) ?? 0;
    if (seen.has(key) || n >= perKind) continue;
    seen.add(key);
    ofKind.set(t.kind, n + 1);
    out.push(t);
  }
  return out;
}

/** lastPostAt of a player / media from the newest-post maps (post.groupBy by playerId / mediaSourceId). */
export function withLastPosts(t: FollowTarget, byPlayer: Map<string, Date>, byMedia: Map<string, Date>): FollowTarget {
  const at = t.kind === "PLAYER" ? byPlayer.get(t.targetId) : t.kind === "MEDIA" ? byMedia.get(t.targetId) : undefined;
  return at ? { ...t, lastPostAt: at.toISOString() } : t;
}
```

- [ ] **Step 4:** run the test — PASS. `npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/follows.ts api/src/lib/follows.test.ts
git commit -m "api(follows): карточки подписок, порядок, рекомендации"
```

---

### Task 6: Contracts for the tab

**Files:**
- Create: `api/src/contracts/follows.ts`
- Modify: `api/src/contracts/index.ts`, `web/src/types/api.ts`

- [ ] **Step 1: Schemas**

```ts
// api/src/contracts/follows.ts — tab «Подписки»: GET /me/subscriptions (routes/me-subscriptions.ts), PATCH /subscriptions/:id.
import { z } from "zod";
import { nullableDate, num, platformSchema, str } from "./common";

export const followKindSchema = z.enum(["PLAYER", "STREAMER", "MEDIA"]);

export const followItemSchema = z.object({
  id: str.describe("Subscription id (DELETE / PATCH /subscriptions/:id); null for a suggestion"),
  kind: followKindSchema.describe("STREAMER = a Twitch/YouTube channel without a player"),
  targetId: z.string().describe("Player | Stream | MediaSource id: POST /subscriptions {playerId|streamId|mediaSourceId}"),
  slug: z.string(),
  nameEn: z.string().describe("Player nameEn | channel name | media name"),
  nameRu: str.describe("Players only"),
  avatarUrl: str,
  href: str.describe("/players/<slug> | /streams/<slug> | a media's t.me / x.com link; null when a media has none"),
  notify: z.boolean().describe("The bell; false for a suggestion"),
  live: z.object({ viewers: z.int().nullable() }).nullable().describe("Live now (checker-confirmed within 10 min)"),
  platform: platformSchema.nullable().describe("Streamers; players: their live channel's, else their first channel's"),
  prizeTotal: num.describe("Players: totalLive, USD"),
  lastPostAt: nullableDate.describe("Players / media: newest published post"),
  lastLiveAt: nullableDate.describe("Streamers: when the checker last saw the channel live"),
  hasStream: z.boolean().describe("Players: has an active channel («Игрок · Стример»); streamers: true"),
});

export const myFollowsSchema = z.object({
  items: z.array(followItemSchema).describe("My subscriptions: live first, then the newest subscription"),
  suggestions: z
    .array(followItemSchema)
    .describe("≤5 targets I don't follow: live channels, then players, then media by followers; ≤3 of a kind"),
});

export const subscriptionNotifySchema = z.object({ id: z.string(), notify: z.boolean() });
```

- [ ] **Step 2: Register.** In `api/src/contracts/index.ts` add the import

```ts
import { followItemSchema, followKindSchema, myFollowsSchema, subscriptionNotifySchema } from "./follows";
```

and after `ReferrerClaim: referrerClaimSchema,`:

```ts

  FollowKind: followKindSchema,
  FollowItem: followItemSchema,
  MyFollows: myFollowsSchema,
  SubscriptionNotify: subscriptionNotifySchema,
```

In `web/src/types/api.ts`, in the `export type { … } from "./contracts"` list (alphabetical): `FollowItem,` and `FollowKind,` after `FestivalResult,`; `MyFollows,` after `MyCounts,`; `SubscriptionNotify,` after `StreamRelated,`.

- [ ] **Step 3:** `cd $WT/api && npm run contracts && npx vitest run src/contracts && npx tsc --noEmit` — PASS.

- [ ] **Step 4: Commit**

```bash
git add api/src/contracts/follows.ts api/src/contracts/index.ts web/src/types/contracts.d.ts web/src/types/api.ts
git commit -m "api(follows): контракты вкладки «Подписки»"
```

---

### Task 7: `GET /me/subscriptions`

**Files:**
- Create: `api/src/routes/me-subscriptions.ts`, `api/src/routes/me-subscriptions.test.ts`
- Modify: `api/src/routes/me.ts` (mount)

- [ ] **Step 1: Failing tests**

```ts
// api/src/routes/me-subscriptions.test.ts — GET /me/subscriptions (tab «Подписки»).
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import meSubscriptionsRouter from "./me-subscriptions";
import { requireAuth } from "../middleware/auth";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { forgetUser } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { myFollowsSchema } from "../contracts/follows";

process.env.API_JWT_SECRET = "me-subscriptions-test-secret";
const token = jwt.sign({ sub: "g-ms", email: "a@b.c", name: "Ann" }, "me-subscriptions-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/me", requireAuth, meSubscriptionsRouter); // in the app it sits behind me.ts's requireAuth
  app.use(errorHandler);
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

/** Every query the route makes answers "nothing"; a test overrides what it checks. */
const EMPTY: FakeSpec = {
  "subscription.findMany": [],
  "stream.findMany": [],
  "player.findMany": [],
  "mediaSource.findMany": [],
  "post.groupBy": [],
};

async function call(spec: FakeSpec, auth = true) {
  forgetUser("g-ms"); // resolveUser caches the user for a minute; each call scripts its own
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...EMPTY, ...spec });
  const res = await fetch(`${base}/me/subscriptions`, { headers: auth ? { authorization: `Bearer ${token}` } : {} });
  return { status: res.status, body: await res.json() };
}

const live = (o: Record<string, unknown> = {}) => ({ platform: "TWITCH", isLive: false, lastChecked: null, viewerCount: null, lastLiveAt: null, ...o });
const player = (id: string, o: Record<string, unknown> = {}) =>
  ({ id, slug: `p-${id}`, nameEn: `Player ${id}`, nameRu: null, photoUrl: null, totalLive: null, streams: [], ...o });
const stream = (id: string, o: Record<string, unknown> = {}) =>
  ({ id, slug: `s-${id}`, channelName: `Channel ${id}`, avatarUrl: null, ...live(), ...o });
const media = (id: string, o: Record<string, unknown> = {}) =>
  ({ id, slug: `m-${id}`, name: `Media ${id}`, avatarUrl: null, tgChannel: null, xHandle: null, ...o });
const sub = (id: string, createdAt: string, o: Record<string, unknown>) =>
  ({ id, notify: true, createdAt: new Date(createdAt), player: null, stream: null, mediaSource: null, ...o });

/** Parses with the contract and checks the body has nothing beyond it. */
const parse = (body: unknown) => {
  const parsed = myFollowsSchema.parse(body);
  expect(parsed).toEqual(body);
  return parsed;
};

describe("GET /me/subscriptions", () => {
  it("my follows as cards: live first, then the newest subscription", async () => {
    const r = await call({
      "subscription.findMany": [
        sub("s3", "2026-12-10T00:00:00Z", { notify: false, mediaSource: media("ms1", { tgChannel: "pokernews" }) }),
        sub("s1", "2026-12-01T00:00:00Z", { player: player("pl1", { nameRu: "Иван Петров", totalLive: 1_800_000 }) }),
        sub("s2", "2026-11-01T00:00:00Z", { stream: stream("st1", { isLive: true, lastChecked: new Date(), viewerCount: 1240 }) }),
      ],
      "post.groupBy": (a: { by: string[] }) =>
        a.by[0] === "playerId"
          ? [{ playerId: "pl1", _max: { createdAt: new Date("2026-12-12T09:00:00Z") } }]
          : [{ mediaSourceId: "ms1", _max: { createdAt: new Date("2026-12-11T09:00:00Z") } }],
    });
    expect(r.status).toBe(200);
    const body = parse(r.body);
    expect(body.items.map((i) => i.id)).toEqual(["s2", "s3", "s1"]);
    expect(body.items[0]).toMatchObject({ kind: "STREAMER", targetId: "st1", href: "/streams/s-st1", live: { viewers: 1240 }, platform: "TWITCH", hasStream: true, notify: true });
    expect(body.items[1]).toMatchObject({ kind: "MEDIA", targetId: "ms1", href: "https://t.me/pokernews", notify: false, lastPostAt: "2026-12-11T09:00:00.000Z" });
    expect(body.items[2]).toMatchObject({
      kind: "PLAYER", targetId: "pl1", nameRu: "Иван Петров", href: "/players/p-pl1", prizeTotal: 1_800_000,
      hasStream: false, live: null, lastPostAt: "2026-12-12T09:00:00.000Z",
    });
  });

  it("a stale live flag reads as offline; the last live time is passed", async () => {
    const r = await call({
      "subscription.findMany": [
        sub("s1", "2026-12-01T00:00:00Z", {
          stream: stream("st1", { isLive: true, lastChecked: new Date(Date.now() - 3_600_000), viewerCount: 5, lastLiveAt: new Date("2026-12-09T20:00:00Z") }),
        }),
      ],
    });
    expect(parse(r.body).items[0]).toMatchObject({ live: null, lastLiveAt: "2026-12-09T20:00:00.000Z" });
  });

  it("a player with a live channel is live, with that channel's platform", async () => {
    const r = await call({
      "subscription.findMany": [
        sub("s1", "2026-12-01T00:00:00Z", {
          player: player("pl1", { streams: [live({ platform: "YOUTUBE" }), live({ isLive: true, lastChecked: new Date(), viewerCount: 50 })] }),
        }),
      ],
    });
    expect(parse(r.body).items[0]).toMatchObject({ kind: "PLAYER", live: { viewers: 50 }, platform: "TWITCH", hasStream: true });
  });

  it("suggestions: live first, nothing I follow, ≤3 of a kind, 5 in all", async () => {
    let playerWhere: unknown;
    const r = await call({
      "subscription.findMany": [sub("s1", "2026-12-01T00:00:00Z", { player: player("pl1") })],
      "stream.findMany": [
        // a followed player's channel: not suggested
        { ...stream("st8", { isLive: true, lastChecked: new Date(), viewerCount: 900 }), player: player("pl1") },
        { ...stream("st9", { isLive: true, lastChecked: new Date(), viewerCount: 300 }), player: null },
      ],
      "player.findMany": (a: { where: unknown }) => {
        playerWhere = a.where;
        return [player("pl2"), player("pl3"), player("pl4"), player("pl5")];
      },
      "mediaSource.findMany": [media("ms1"), media("ms2")],
    });
    const body = parse(r.body);
    expect(body.suggestions.map((s) => `${s.kind}:${s.targetId}`)).toEqual(["STREAMER:st9", "PLAYER:pl2", "PLAYER:pl3", "PLAYER:pl4", "MEDIA:ms1"]);
    expect(body.suggestions.every((s) => s.id === null && s.notify === false)).toBe(true);
    expect(playerWhere).toEqual({ isActive: true, id: { notIn: ["pl1"] } });
  });

  it("no subscriptions: no items, suggestions still there", async () => {
    const r = await call({ "player.findMany": [player("pl2")], "mediaSource.findMany": [media("ms1")] });
    expect(parse(r.body)).toMatchObject({ items: [], suggestions: [{ targetId: "pl2" }, { targetId: "ms1" }] });
  });

  it("needs a token", async () => {
    expect((await call({}, false)).status).toBe(401);
  });
});
```

- [ ] **Step 2:** `cd $WT/api && npx vitest run src/routes/me-subscriptions.test.ts` — FAIL (module not found).

- [ ] **Step 3: Implement** `api/src/routes/me-subscriptions.ts`:

```ts
// api/src/routes/me-subscriptions.ts — tab «Подписки»: my follows as cards + suggestions (lib/follows.ts).
// Mounted inside routes/me.ts, behind its requireAuth (so the user is resolved once per request).
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import type { AuthRequest } from "../middleware/auth";
import { STALE_LIVE_MS } from "../lib/streams";
import {
  SUGGESTIONS_MAX, mediaTarget, pickSuggestions, playerTarget, sortFollows, streamTarget, withLastPosts,
  type FollowKind, type FollowTarget,
} from "../lib/follows";

const router = Router();

const LIVE_COLS = { platform: true, isLive: true, lastChecked: true, viewerCount: true, lastLiveAt: true } as const;
const PLAYER_FACE = {
  id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true, totalLive: true,
  streams: { where: { active: true }, select: LIVE_COLS },
} as const;
const STREAM_FACE = { id: true, slug: true, channelName: true, avatarUrl: true, ...LIVE_COLS } as const;
const MEDIA_FACE = { id: true, slug: true, name: true, avatarUrl: true, tgChannel: true, xHandle: true } as const;

/** Cards on the tab (filters and search run in the browser over all of them). */
const FOLLOWS_MAX = 500;
/** Live channels looked at for suggestions. */
const LIVE_SCAN = 10;

const keyOf = (t: { kind: FollowKind; targetId: string }) => `${t.kind}:${t.targetId}`;

// GET /me/subscriptions — { items, suggestions } (contracts/follows.ts)
router.get("/subscriptions", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const now = new Date();
  const subs = await prisma.subscription.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: FOLLOWS_MAX,
    select: {
      id: true, notify: true, createdAt: true,
      player: { select: PLAYER_FACE },
      stream: { select: STREAM_FACE },
      mediaSource: { select: MEDIA_FACE },
    },
  });
  const rows = subs.flatMap((s) => {
    const target = s.player
      ? playerTarget(s.player, now)
      : s.stream
        ? streamTarget(s.stream, now)
        : s.mediaSource
          ? mediaTarget(s.mediaSource)
          : null;
    return target ? [{ target, id: s.id, notify: s.notify, createdAt: s.createdAt }] : [];
  });
  const followed = new Set(rows.map((r) => keyOf(r.target)));
  const idsOf = (kind: FollowKind) => rows.filter((r) => r.target.kind === kind).map((r) => r.target.targetId);

  // Suggestions: live channels (a player's channel suggests the player), then players and media by followers
  const [liveStreams, players, media] = await Promise.all([
    prisma.stream.findMany({
      where: { active: true, isLive: true, lastChecked: { gte: new Date(now.getTime() - STALE_LIVE_MS) } },
      orderBy: { viewerCount: { sort: "desc", nulls: "last" } },
      take: LIVE_SCAN,
      select: { ...STREAM_FACE, player: { select: PLAYER_FACE } },
    }),
    prisma.player.findMany({
      where: { isActive: true, id: { notIn: idsOf("PLAYER") } },
      orderBy: [{ subscriptions: { _count: "desc" } }, { totalLive: { sort: "desc", nulls: "last" } }],
      take: SUGGESTIONS_MAX,
      select: PLAYER_FACE,
    }),
    prisma.mediaSource.findMany({
      where: { active: true, id: { notIn: idsOf("MEDIA") } },
      orderBy: [{ subscriptions: { _count: "desc" } }, { name: "asc" }],
      take: SUGGESTIONS_MAX,
      select: MEDIA_FACE,
    }),
  ]);
  const notFollowed = (ts: FollowTarget[]) => ts.filter((t) => !followed.has(keyOf(t)));
  const picked = pickSuggestions([
    notFollowed(liveStreams.map((s) => (s.player ? playerTarget(s.player, now) : streamTarget(s, now)))),
    notFollowed(players.map((p) => playerTarget(p, now))),
    notFollowed(media.map(mediaTarget)),
  ]);

  // Newest post of every player / media on the page (items and suggestions together)
  const all = [...rows.map((r) => r.target), ...picked];
  const ofKind = (kind: FollowKind) => all.filter((t) => t.kind === kind).map((t) => t.targetId);
  const [postsByPlayer, postsByMedia] = await Promise.all([
    prisma.post.groupBy({ by: ["playerId"], where: { published: true, playerId: { in: ofKind("PLAYER") } }, _max: { createdAt: true } }),
    prisma.post.groupBy({ by: ["mediaSourceId"], where: { published: true, mediaSourceId: { in: ofKind("MEDIA") } }, _max: { createdAt: true } }),
  ]);
  const byPlayer = new Map<string, Date>();
  for (const g of postsByPlayer) if (g.playerId && g._max.createdAt) byPlayer.set(g.playerId, g._max.createdAt);
  const byMedia = new Map<string, Date>();
  for (const g of postsByMedia) if (g.mediaSourceId && g._max.createdAt) byMedia.set(g.mediaSourceId, g._max.createdAt);
  const fill = (t: FollowTarget) => withLastPosts(t, byPlayer, byMedia);

  res.json({
    items: sortFollows(rows.map((r) => ({ item: { ...fill(r.target), id: r.id, notify: r.notify }, createdAt: r.createdAt }))),
    suggestions: picked.map((t) => ({ ...fill(t), id: null, notify: false })),
  });
}));

export default router;
```

Mount in `api/src/routes/me.ts`: next to `import meActivityRouter from "./me-activity";` add `import meSubscriptionsRouter from "./me-subscriptions";`, and replace

```ts
// history, predictions, referrals, referrer, counts — behind the same requireAuth (one resolveUser per request)
router.use(meActivityRouter);
```

with

```ts
// history, predictions, referrals, referrer, counts; the «Подписки» tab — behind the same requireAuth (one resolveUser per request)
router.use(meActivityRouter);
router.use(meSubscriptionsRouter);
```

If `tsc` complains about the `groupBy` call (Prisma's groupBy generics are strict), annotate it the way Prisma's error suggests — e.g. add `orderBy: { playerId: "asc" }`; do not change what is selected.

- [ ] **Step 4:** `cd $WT/api && npx vitest run && npx tsc --noEmit` — PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/routes/me-subscriptions.ts api/src/routes/me-subscriptions.test.ts api/src/routes/me.ts
git commit -m "api(follows): GET /me/subscriptions — подписки и рекомендации"
```

---

### Task 8: Tab badge — `subscriptions` in `GET /me/counts`

**Files:**
- Modify: `api/src/contracts/activity.ts`, `api/src/routes/me-activity.ts`, `api/src/routes/me-activity.test.ts`

- [ ] **Step 1: Failing test.** In `api/src/routes/me-activity.test.ts` replace `describe("GET /me/counts", …)` with:

```ts
describe("GET /me/counts", () => {
  it("counts my markets still waiting for a result and all my subscriptions", async () => {
    let where: unknown;
    let subWhere: unknown;
    const r = await call({
      "market.count": (a: { where: unknown }) => { where = a.where; return 3; },
      "subscription.count": (a: { where: unknown }) => { subWhere = a.where; return 14; },
    }, "/me/counts");
    expect(myCountsSchema.parse(r.body)).toEqual({ predictions: 3, subscriptions: 14 });
    expect(where).toEqual({ status: { in: ["OPEN", "CLOSED"] }, stakes: { some: { userId: "u1" } } });
    expect(subWhere).toEqual({ userId: "u1" });
  });
});
```

- [ ] **Step 2:** `cd $WT/api && npx vitest run src/routes/me-activity.test.ts` — FAIL.

- [ ] **Step 3: Implement.** `api/src/contracts/activity.ts`:

```ts
export const myCountsSchema = z.object({
  predictions: z.int().describe("Markets with my stake that are OPEN or CLOSED (no result yet)"),
  subscriptions: z.int().describe("All my subscriptions: players, streamers, media"),
});
```

`api/src/routes/me-activity.ts`, replace the `/counts` handler:

```ts
// GET /me/counts — numbers for the /me tab badges
router.get("/counts", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const [predictions, subscriptions] = await Promise.all([
    // an OPEN market past closesAt still waits for its result, so OPEN + CLOSED needs no effectiveStatus
    prisma.market.count({ where: { status: { in: ["OPEN", "CLOSED"] }, stakes: { some: { userId } } } }),
    prisma.subscription.count({ where: { userId } }),
  ]);
  res.json({ predictions, subscriptions });
}));
```

- [ ] **Step 4:** `cd $WT/api && npm run contracts && npx vitest run && npx tsc --noEmit` — PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/contracts/activity.ts api/src/routes/me-activity.ts api/src/routes/me-activity.test.ts web/src/types/contracts.d.ts
git commit -m "api(me): счётчик подписок в /me/counts"
```

---

### Task 9: Texts

**Files:** `web/messages/ru.json`, `web/messages/en.json`. Insert as text with the Edit tool, never re-serialize (that reorders numeric keys).

- [ ] **Step 1:** In `web/messages/ru.json`, inside `"me"`, insert immediately **before** the line `    "memberSince": "С нами с {date}",` (after the closing `    },` of `"predictions"`):

```json
    "subscriptions": {
      "filters": { "ALL": "Все", "PLAYER": "Игроки", "STREAMER": "Стримеры", "MEDIA": "Медиа" },
      "search": "Найти в подписках",
      "following": "Подписан",
      "unfollow": "Отписаться",
      "follow": "Подписаться",
      "bellOn": "Включить уведомления",
      "bellOff": "Выключить уведомления",
      "liveBadge": "LIVE",
      "showMore": "Показать ещё {count}",
      "empty": "Вы пока ни на кого не подписаны.",
      "findPlayers": "Найти игроков →",
      "nothingFound": "Ничего не нашлось.",
      "error": "Не удалось загрузить подписки.",
      "suggestTitle": "Вам может понравиться",
      "suggestSub": "Похожи на тех, на кого вы подписаны",
      "suggestSubNew": "Популярное на PokerLife",
      "allPlayers": "Все игроки",
      "kind": {
        "player": "Игрок",
        "playerStreamer": "Игрок · Стример",
        "streamer": "Стример",
        "streamerOn": "Стример · {platform}",
        "media": "Медиа"
      },
      "meta": {
        "notifyOff": "Уведомления выключены",
        "live": "В эфире",
        "liveViewers": "{count, plural, one {В эфире · # зритель} few {В эфире · # зрителя} other {В эфире · # зрителей}}",
        "prize": "{amount} призовых",
        "postToday": "пост сегодня",
        "postYesterday": "пост вчера",
        "postDays": "{count, plural, one {пост # день назад} few {пост # дня назад} other {пост # дней назад}}",
        "wasLiveToday": "был в эфире сегодня",
        "wasLiveYesterday": "был в эфире вчера",
        "wasLiveDays": "{count, plural, one {был в эфире # день назад} few {был в эфире # дня назад} other {был в эфире # дней назад}}"
      }
    },
```

In `web/messages/en.json`, immediately before `    "memberSince": "Member since {date}",`:

```json
    "subscriptions": {
      "filters": { "ALL": "All", "PLAYER": "Players", "STREAMER": "Streamers", "MEDIA": "Media" },
      "search": "Search your follows",
      "following": "Following",
      "unfollow": "Unfollow",
      "follow": "Follow",
      "bellOn": "Turn on notifications",
      "bellOff": "Turn off notifications",
      "liveBadge": "LIVE",
      "showMore": "Show {count} more",
      "empty": "You don't follow anyone yet.",
      "findPlayers": "Find players →",
      "nothingFound": "Nothing found.",
      "error": "Couldn't load your follows.",
      "suggestTitle": "You may like",
      "suggestSub": "Similar to the ones you follow",
      "suggestSubNew": "Popular on PokerLife",
      "allPlayers": "All players",
      "kind": {
        "player": "Player",
        "playerStreamer": "Player · Streamer",
        "streamer": "Streamer",
        "streamerOn": "Streamer · {platform}",
        "media": "Media"
      },
      "meta": {
        "notifyOff": "Notifications off",
        "live": "Live",
        "liveViewers": "{count, plural, one {Live · # viewer} other {Live · # viewers}}",
        "prize": "{amount} in prizes",
        "postToday": "posted today",
        "postYesterday": "posted yesterday",
        "postDays": "{count, plural, one {posted # day ago} other {posted # days ago}}",
        "wasLiveToday": "live earlier today",
        "wasLiveYesterday": "last live yesterday",
        "wasLiveDays": "{count, plural, one {last live # day ago} other {last live # days ago}}"
      }
    },
```

(The card capitalises the first letter of the joined meta line, so lower-case starts are intended: «$1.8M призовых · пост сегодня», «Пост вчера», «Был в эфире 3 дня назад».) `me.tabs.subscriptions` («Подписки» / «Following») already exists.

- [ ] **Step 2:** from `$WT`: `node -e "for (const f of ['ru','en']) JSON.parse(require('fs').readFileSync('web/messages/'+f+'.json','utf8'))"` — no error. `git diff --stat web/messages` — only insertions (about 40 lines per file).

- [ ] **Step 3: Commit**

```bash
git add web/messages/ru.json web/messages/en.json
git commit -m "web(me): тексты вкладки «Подписки»"
```

---

### Task 10: `features/subscribe` — stream targets, the tab's query, the bell

**Files:**
- Modify: `web/src/types/api.ts` (`Subscription`), `web/src/features/subscribe/model/cache.ts`, `model/cache.test.ts`, `model/use-subscriptions.ts`, `model/use-subscription.ts`, `index.ts`
- Create: `web/src/features/subscribe/model/use-my-follows.ts`, `model/use-toggle-notify.ts`, `lib/follow-target.ts`, `lib/follow-target.test.ts`

- [ ] **Step 1: Failing tests.** Replace `web/src/features/subscribe/model/cache.test.ts` with:

```ts
import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { FollowItem, MyFollows, Subscription } from "@/types/api";
import { followersKey } from "@/entities/player";
import { MY_FOLLOWS_KEY, addPendingSubscription, bumpFollowers, isPendingSubscription, removeSubscription, setFollowNotify } from "./cache";

describe("followers", () => {
  it("bumps a cached count; nothing cached → nothing written", () => {
    const qc = new QueryClient();
    bumpFollowers(qc, "pl1", 1);
    expect(qc.getQueryData(followersKey("pl1"))).toBeUndefined();
    qc.setQueryData(followersKey("pl1"), { followersCount: 7 });
    bumpFollowers(qc, "pl1", 1);
    expect(qc.getQueryData(followersKey("pl1"))).toEqual({ followersCount: 8 });
    bumpFollowers(qc, "pl1", -10);
    expect(qc.getQueryData(followersKey("pl1"))).toEqual({ followersCount: 0 });
  });

  it("pending subscription: added at once, recognised, removed by id", () => {
    const qc = new QueryClient();
    qc.setQueryData<Subscription[]>(["subscriptions"], []);
    addPendingSubscription(qc, { playerId: "pl1" });
    const subs = qc.getQueryData<Subscription[]>(["subscriptions"])!;
    expect(subs).toHaveLength(1);
    expect(subs[0].playerId).toBe("pl1");
    expect(isPendingSubscription(subs[0])).toBe(true);
    removeSubscription(qc, subs[0].id);
    expect(qc.getQueryData(["subscriptions"])).toEqual([]);
  });

  it("pending subscription to a stream channel", () => {
    const qc = new QueryClient();
    qc.setQueryData<Subscription[]>(["subscriptions"], []);
    addPendingSubscription(qc, { streamId: "st1" });
    const [sub] = qc.getQueryData<Subscription[]>(["subscriptions"])!;
    expect(sub).toMatchObject({ id: "pending:st1", streamId: "st1", playerId: null, mediaSourceId: null, notify: true });
  });
});

const follow = (id: string, notify: boolean): FollowItem => ({
  id, kind: "PLAYER", targetId: `pl-${id}`, slug: id, nameEn: id, nameRu: null, avatarUrl: null, href: null, notify,
  live: null, platform: null, prizeTotal: null, lastPostAt: null, lastLiveAt: null, hasStream: false,
});

describe("the tab's bell", () => {
  it("flips one subscription in the cached list; nothing cached → nothing written", () => {
    const qc = new QueryClient();
    qc.setQueryData<MyFollows>(MY_FOLLOWS_KEY, { items: [follow("s1", true), follow("s2", true)], suggestions: [] });
    setFollowNotify(qc, "s2", false);
    expect(qc.getQueryData<MyFollows>(MY_FOLLOWS_KEY)!.items.map((i) => i.notify)).toEqual([true, false]);
    const empty = new QueryClient();
    setFollowNotify(empty, "s1", false);
    expect(empty.getQueryData(MY_FOLLOWS_KEY)).toBeUndefined();
  });
});
```

```ts
// web/src/features/subscribe/lib/follow-target.test.ts
import { describe, expect, it } from "vitest";
import { followTarget } from "./follow-target";

describe("followTarget", () => {
  it("the POST /subscriptions body of a card", () => {
    expect(followTarget({ kind: "PLAYER", targetId: "pl1" })).toEqual({ playerId: "pl1" });
    expect(followTarget({ kind: "STREAMER", targetId: "st1" })).toEqual({ streamId: "st1" });
    expect(followTarget({ kind: "MEDIA", targetId: "ms1" })).toEqual({ mediaSourceId: "ms1" });
  });
});
```

- [ ] **Step 2:** `cd $WT/web && npx vitest run src/features/subscribe` — FAIL (missing exports / module).

- [ ] **Step 3: Implement.**

`web/src/types/api.ts` — in `interface Subscription`, after `mediaSourceId: string | null;` add:

```ts
  /** A stream channel without a player (players' channels are followed through the player). */
  streamId: string | null;
  /** The bell on the «Подписки» tab. */
  notify: boolean;
  createdAt: string;
```

`web/src/features/subscribe/model/cache.ts` — replace the file with:

```ts
import type { QueryClient } from "@tanstack/react-query";
import type { MyFollows, Subscription } from "@/types/api";
import { followersKey } from "@/entities/player";

/** Optimistic cache writes of a subscribe / unsubscribe / bell click: the subscriptions list, a player's followers count, the tab list. */

/** GET /me/subscriptions — the «Подписки» tab (cards + suggestions). */
export const MY_FOLLOWS_KEY = ["me", "subscriptions"] as const;

/** Shift a player's cached followers count (only if it is cached). */
export const bumpFollowers = (qc: QueryClient, playerId: string, delta: number) => {
  qc.setQueryData<{ followersCount: number }>(followersKey(playerId), (old) =>
    old ? { followersCount: Math.max(0, old.followersCount + delta) } : old,
  );
};

const PENDING = "pending:";

type PendingBody = { playerId?: string; mediaSourceId?: string; streamId?: string };

/** A subscription shown before the server confirms it (its id is not a real one yet). */
export const addPendingSubscription = (qc: QueryClient, body: PendingBody) => {
  const pending: Subscription = {
    id: `${PENDING}${body.playerId ?? body.mediaSourceId ?? body.streamId}`,
    userId: "",
    playerId: body.playerId ?? null,
    mediaSourceId: body.mediaSourceId ?? null,
    streamId: body.streamId ?? null,
    notify: true,
    createdAt: new Date().toISOString(),
    player: null,
    mediaSource: null,
  };
  qc.setQueryData<Subscription[]>(["subscriptions"], (old) => (old ? [...old, pending] : old));
};

export const isPendingSubscription = (sub: Subscription) => sub.id.startsWith(PENDING);

export const removeSubscription = (qc: QueryClient, subId: string) => {
  qc.setQueryData<Subscription[]>(["subscriptions"], (old) => old?.filter((s) => s.id !== subId));
};

/** Flip one bell in the cached tab list (the caller rolls back on failure). */
export const setFollowNotify = (qc: QueryClient, subId: string, notify: boolean) => {
  qc.setQueryData<MyFollows>(MY_FOLLOWS_KEY, (old) =>
    old ? { ...old, items: old.items.map((i) => (i.id === subId ? { ...i, notify } : i)) } : old,
  );
};
```

`web/src/features/subscribe/model/use-subscriptions.ts`:
- `export type SubscriptionTarget = { playerId?: string; mediaSourceId?: string; streamId?: string };`
- import `MY_FOLLOWS_KEY` from `./cache` (extend the existing `./cache` import);
- at the end of `settle`, add:

```ts
    // the «Подписки» tab and its badge
    void queryClient.invalidateQueries({ queryKey: MY_FOLLOWS_KEY });
    void queryClient.invalidateQueries({ queryKey: ["me", "counts"] });
```

`web/src/features/subscribe/model/use-subscription.ts` — replace `useSubscription`:

```ts
/** Subscription to one player, media source or stream channel: whether the viewer has it, and a click handler that flips it. */
export const useSubscription = ({ playerId, mediaSourceId, streamId }: SubscriptionTarget): SubscriptionState => {
  const guard = useAuthGuard();
  const { data: subscriptions } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();
  const sub = subscriptions?.find(
    (s) =>
      (playerId && s.playerId === playerId) ||
      (mediaSourceId && s.mediaSourceId === mediaSourceId) ||
      (streamId && s.streamId === streamId),
  );

  return {
    canSubscribe: Boolean(playerId || mediaSourceId || streamId),
    subscribed: Boolean(sub),
    toggle: guard(() => {
      if (sub && isPendingSubscription(sub)) return;
      if (sub) unsubscribe.mutate(sub.id);
      else if (playerId) subscribe.mutate({ playerId });
      else if (mediaSourceId) subscribe.mutate({ mediaSourceId });
      else if (streamId) subscribe.mutate({ streamId });
    }),
  };
};
```

and update the `canSubscribe` doc comment in `SubscriptionState` to «(a player, a media source or a stream channel)».

```ts
// web/src/features/subscribe/model/use-my-follows.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyFollows } from "@/types/api";
import { MY_FOLLOWS_KEY } from "./cache";

/** Tab «Подписки»: my follows as cards + suggestions (GET /me/subscriptions); disabled for a guest. */
export const useMyFollows = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: MY_FOLLOWS_KEY,
    queryFn: () => apiFetchWithError<MyFollows>("/me/subscriptions", token, { cache: "no-store" }),
    enabled: !!token,
  });
};
```

```ts
// web/src/features/subscribe/model/use-toggle-notify.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyFollows, SubscriptionNotify } from "@/types/api";
import { MY_FOLLOWS_KEY, setFollowNotify } from "./cache";

type NotifyVars = { id: string; notify: boolean };

/** The bell of one subscription (PATCH /subscriptions/:id). Optimistic in the tab list; a failure rolls it back. */
export const useToggleNotify = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notify }: NotifyVars) =>
      apiFetchWithError<SubscriptionNotify>(`/subscriptions/${id}`, token, { method: "PATCH", body: JSON.stringify({ notify }) }),
    onMutate: async ({ id, notify }) => {
      await qc.cancelQueries({ queryKey: MY_FOLLOWS_KEY });
      const previous = qc.getQueryData<MyFollows>(MY_FOLLOWS_KEY);
      setFollowNotify(qc, id, notify);
      return { previous };
    },
    onError: (_err, _vars, context) => qc.setQueryData(MY_FOLLOWS_KEY, context?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: MY_FOLLOWS_KEY }),
  });
};
```

```ts
// web/src/features/subscribe/lib/follow-target.ts
import type { FollowItem } from "@/types/api";
import type { SubscriptionTarget } from "../model/use-subscriptions";

/** POST /subscriptions body of a «Подписки» card. */
export const followTarget = ({ kind, targetId }: Pick<FollowItem, "kind" | "targetId">): SubscriptionTarget =>
  kind === "PLAYER" ? { playerId: targetId } : kind === "MEDIA" ? { mediaSourceId: targetId } : { streamId: targetId };
```

`web/src/features/subscribe/index.ts` — add:

```ts
export { useMyFollows } from "./model/use-my-follows";
export { useToggleNotify } from "./model/use-toggle-notify";
export { MY_FOLLOWS_KEY } from "./model/cache";
export { followTarget } from "./lib/follow-target";
```

- [ ] **Step 4:** `cd $WT/web && npx vitest run src/features/subscribe && npx eslint src/features/subscribe && npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/types/api.ts web/src/features/subscribe
git commit -m "web(subscribe): подписка на канал, список вкладки, колокольчик"
```

---

### Task 11: Buttons — `FollowButton`, `NotifyBell`, `SubscribeStreamButton`; the stream page

**Files:**
- Create: `web/src/features/subscribe/ui/follow-button.tsx`, `ui/notify-bell.tsx`, `ui/subscribe-stream-button.tsx`
- Modify: `web/src/features/subscribe/index.ts`, `web/src/app/[locale]/streams/[slug]/stream-view.tsx`

- [ ] **Step 1: Implement**

```tsx
// web/src/features/subscribe/ui/follow-button.tsx
"use client";

import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { useSubscription } from "../model/use-subscription";
import { useSubscriptions, type SubscriptionTarget } from "../model/use-subscriptions";

type FollowButtonProps = {
  target: SubscriptionTarget;
  /** A card from my subscriptions: reads «Подписан» until the subscriptions list has loaded. */
  assumeSubscribed?: boolean;
  className?: string;
};

/**
 * «Подписан» (ghost; a click unsubscribes) / «Подписаться» (solid) on a «Подписки» card. Disabled until the
 * subscriptions list is loaded: before that a click could not tell subscribe from unsubscribe.
 */
export const FollowButton = ({ target, assumeSubscribed = false, className }: FollowButtonProps) => {
  const t = useTranslations("me.subscriptions");
  const { data: subscriptions } = useSubscriptions();
  const { subscribed, toggle } = useSubscription(target);
  const on = subscriptions ? subscribed : assumeSubscribed;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!subscriptions}
      aria-pressed={on}
      title={on ? t("unfollow") : undefined}
      className={cn(pill({ tone: on ? "ghost" : "solid", size: "sm" }), "min-w-0", className)}
    >
      {on ? t("following") : t("follow")}
    </button>
  );
};
```

```tsx
// web/src/features/subscribe/ui/notify-bell.tsx
"use client";

import { Bell, BellOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { useToggleNotify } from "../model/use-toggle-notify";

type NotifyBellProps = { subscriptionId: string; notify: boolean };

/** Round bell on a «Подписки» card: notifications about this subscription on/off (sent by part 5). */
export const NotifyBell = ({ subscriptionId, notify }: NotifyBellProps) => {
  const t = useTranslations("me.subscriptions");
  const toggle = useToggleNotify();
  const Icon = notify ? Bell : BellOff;
  const label = notify ? t("bellOff") : t("bellOn");
  return (
    <button
      type="button"
      onClick={() => toggle.mutate({ id: subscriptionId, notify: !notify })}
      aria-pressed={notify}
      aria-label={label}
      title={label}
      className={cn(pill({ tone: "ghost", size: "sm" }), "w-[34px] px-0", notify ? "text-foreground" : "text-muted-foreground")}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
};
```

```tsx
// web/src/features/subscribe/ui/subscribe-stream-button.tsx
"use client";

import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { useSubscription } from "../model/use-subscription";

type SubscribeStreamButtonProps = { streamId: string; className?: string };

/** «Подписаться / Вы подписаны» for a channel without a player (stream page); a player's channel is followed via the player. */
export const SubscribeStreamButton = ({ streamId, className }: SubscribeStreamButtonProps) => {
  const t = useTranslations("players");
  const { subscribed, toggle } = useSubscription({ streamId });
  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(pill({ tone: subscribed ? "active" : "solid", size: "sm" }), className)}
    >
      {subscribed ? t("subscribed") : t("subscribe")}
    </button>
  );
};
```

(`toggle` is `(e: MouseEvent) => void` from `useAuthGuard`, so it fits `onClick` directly.)

`web/src/features/subscribe/index.ts` — add:

```ts
export { FollowButton } from "./ui/follow-button";
export { NotifyBell } from "./ui/notify-bell";
export { SubscribeStreamButton } from "./ui/subscribe-stream-button";
```

`web/src/app/[locale]/streams/[slug]/stream-view.tsx`:
- change the import to `import { SubscribePlayerButton, SubscribeStreamButton } from "@/features/subscribe";`
- in the channel `Tile` (the one with `<Avatar src={stream.avatarUrl ?? stream.player?.photoUrl} … className="size-12" />`), after the `<a … "hidden sm:inline-flex">{t("openOn", { platform })}</a>` and before `</Tile>`, add:

```tsx
            {!stream.player && <SubscribeStreamButton streamId={stream.id} />}
```

(a stream with a player keeps `SubscribePlayerButton` in the sidebar's player card).

- [ ] **Step 2:** `cd $WT/web && npx eslint src/features/subscribe "src/app/[locale]/streams" && npx tsc --noEmit` — clean.

- [ ] **Step 3: Commit**

```bash
git add web/src/features/subscribe "web/src/app/[locale]/streams/[slug]/stream-view.tsx"
git commit -m "web(subscribe): кнопки карточки подписки, подписка на канал на странице стрима"
```

---

### Task 12: Entity `follow` — the card and its texts

**Files:**
- Create: `web/src/entities/follow/lib/follow-text.ts`, `lib/follow-text.test.ts`, `ui/follow-card.tsx`, `ui/follow-card-skeleton.tsx`, `index.ts`

- [ ] **Step 1: Failing test**

```ts
// web/src/entities/follow/lib/follow-text.test.ts
import { describe, it, expect } from "vitest";
import type { FollowItem } from "@/types/api";
import { daysAgo, followEyebrow, followMeta } from "./follow-text";

const item = (o: Partial<FollowItem>): FollowItem => ({
  id: "s1", kind: "PLAYER", targetId: "pl1", slug: "ivan", nameEn: "Ivan", nameRu: null, avatarUrl: null, href: "/players/ivan",
  notify: true, live: null, platform: null, prizeTotal: null, lastPostAt: null, lastLiveAt: null, hasStream: false, ...o,
});
const now = Date.parse("2026-12-12T12:00:00Z");
const ctx = { now, timeZone: "Europe/Moscow", locale: "ru" };

describe("daysAgo (calendar days in the zone)", () => {
  it("counts days, not 24-hour spans", () => {
    expect(daysAgo("2026-12-12T08:00:00Z", now, "Europe/Moscow")).toBe(0);
    expect(daysAgo("2026-12-11T22:00:00Z", now, "Europe/Moscow")).toBe(0); // 01:00 on the 12th in Moscow
    expect(daysAgo("2026-12-11T20:00:00Z", now, "Europe/Moscow")).toBe(1); // 23:00 on the 11th
    expect(daysAgo("2026-12-09T12:00:00Z", now, "Europe/Moscow")).toBe(3);
  });
});

describe("followEyebrow", () => {
  it("kind line", () => {
    expect(followEyebrow(item({}))).toEqual({ key: "kind.player" });
    expect(followEyebrow(item({ hasStream: true }))).toEqual({ key: "kind.playerStreamer" });
    expect(followEyebrow(item({ kind: "STREAMER", platform: "TWITCH" }))).toEqual({ key: "kind.streamerOn", values: { platform: "Twitch" } });
    expect(followEyebrow(item({ kind: "STREAMER", platform: null }))).toEqual({ key: "kind.streamer" });
    expect(followEyebrow(item({ kind: "MEDIA" }))).toEqual({ key: "kind.media" });
  });
});

describe("followMeta", () => {
  it("player: prize and the newest post", () => {
    expect(followMeta(item({ prizeTotal: 1_800_000, lastPostAt: "2026-12-12T08:00:00Z" }), ctx)).toEqual([
      { key: "meta.prize", values: { amount: "$1.8M" } },
      { key: "meta.postToday" },
    ]);
  });
  it("live wins, with viewers when known", () => {
    expect(followMeta(item({ live: { viewers: 1240 }, prizeTotal: 5 }), ctx)).toEqual([{ key: "meta.liveViewers", values: { count: 1240 } }]);
    expect(followMeta(item({ kind: "STREAMER", live: { viewers: null } }), ctx)).toEqual([{ key: "meta.live" }]);
  });
  it("a bell that is off says so; a suggestion (no subscription) never does", () => {
    expect(followMeta(item({ notify: false, live: { viewers: 3 } }), ctx)).toEqual([{ key: "meta.notifyOff" }]);
    expect(followMeta(item({ id: null, notify: false, prizeTotal: 1_800_000 }), ctx)).toEqual([{ key: "meta.prize", values: { amount: "$1.8M" } }]);
  });
  it("streamer: when last live; nothing past 30 days or before mount", () => {
    expect(followMeta(item({ kind: "STREAMER", lastLiveAt: "2026-12-09T12:00:00Z" }), ctx)).toEqual([{ key: "meta.wasLiveDays", values: { count: 3 } }]);
    expect(followMeta(item({ kind: "STREAMER", lastLiveAt: "2026-12-11T12:00:00Z" }), ctx)).toEqual([{ key: "meta.wasLiveYesterday" }]);
    expect(followMeta(item({ kind: "STREAMER", lastLiveAt: "2026-10-01T12:00:00Z" }), ctx)).toEqual([]);
    expect(followMeta(item({ kind: "STREAMER", lastLiveAt: "2026-12-09T12:00:00Z" }), { ...ctx, now: null })).toEqual([]);
  });
  it("media: the newest post", () => {
    expect(followMeta(item({ kind: "MEDIA", lastPostAt: "2026-12-11T09:00:00Z" }), ctx)).toEqual([{ key: "meta.postYesterday" }]);
    expect(followMeta(item({ kind: "MEDIA", lastPostAt: "2026-12-05T09:00:00Z" }), ctx)).toEqual([{ key: "meta.postDays", values: { count: 7 } }]);
  });
});
```

- [ ] **Step 2:** `cd $WT/web && npx vitest run src/entities/follow` — FAIL (module not found).

- [ ] **Step 3: Implement**

```ts
// web/src/entities/follow/lib/follow-text.ts — a «Подписки» card's kind line and meta line, as keys of "me.subscriptions".
import type { FollowItem } from "@/types/api";
import { PLATFORM_NAME } from "@/lib/derive";
import { formatMoney } from "@/lib/format";

export type FollowText = { key: string; values?: Record<string, string | number> };

/** Activity older than this is not worth a line. */
export const RECENT_DAYS = 30;

const DAY = 86_400_000;

/** Midnight (as a UTC timestamp) of the calendar day `t` falls on in `timeZone`. */
const dayStart = (t: number, timeZone: string) =>
  Date.parse(`${new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(t)}T00:00:00Z`);

/** Calendar days from `iso` to `now` in `timeZone`: 0 = same day, 1 = yesterday. */
export const daysAgo = (iso: string, now: number, timeZone: string): number =>
  Math.max(0, Math.round((dayStart(now, timeZone) - dayStart(Date.parse(iso), timeZone)) / DAY));

const ago = (prefix: "post" | "wasLive", iso: string | null, now: number | null, timeZone: string): FollowText | null => {
  if (!iso || now === null) return null;
  const days = daysAgo(iso, now, timeZone);
  if (days > RECENT_DAYS) return null;
  if (days === 0) return { key: `meta.${prefix}Today` };
  if (days === 1) return { key: `meta.${prefix}Yesterday` };
  return { key: `meta.${prefix}Days`, values: { count: days } };
};

const present = (t: FollowText | null): t is FollowText => t !== null;

/** «Игрок» / «Игрок · Стример» / «Стример · Twitch» / «Медиа». */
export const followEyebrow = (item: FollowItem): FollowText => {
  if (item.kind === "MEDIA") return { key: "kind.media" };
  if (item.kind === "STREAMER") {
    return item.platform ? { key: "kind.streamerOn", values: { platform: PLATFORM_NAME[item.platform] } } : { key: "kind.streamer" };
  }
  return { key: item.hasStream ? "kind.playerStreamer" : "kind.player" };
};

type MetaContext = { now: number | null; timeZone: string; locale: string };

/**
 * The meta line's parts (the card joins them with « · »): a bell that is off says only that; live says viewers;
 * otherwise a player shows prize + newest post, a streamer when they were last live, a media its newest post.
 * `now` is null before mount (useNow): no relative parts then.
 */
export const followMeta = (item: FollowItem, { now, timeZone, locale }: MetaContext): FollowText[] => {
  if (item.id !== null && !item.notify) return [{ key: "meta.notifyOff" }];
  if (item.live) return [item.live.viewers != null ? { key: "meta.liveViewers", values: { count: item.live.viewers } } : { key: "meta.live" }];
  if (item.kind === "STREAMER") return [ago("wasLive", item.lastLiveAt, now, timeZone)].filter(present);
  const prize: FollowText | null =
    item.kind === "PLAYER" && item.prizeTotal ? { key: "meta.prize", values: { amount: formatMoney(item.prizeTotal, "USD", locale, true) } } : null;
  return [prize, ago("post", item.lastPostAt, now, timeZone)].filter(present);
};
```

```tsx
// web/src/entities/follow/ui/follow-card.tsx
"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FollowItem } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { TIME_ZONE } from "@/i18n/routing";
import { localName } from "@/lib/derive";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useNow } from "@/shared/lib";
import { followEyebrow, followMeta } from "../lib/follow-text";

type FaceLinkProps = { href: string | null; className: string; children: ReactNode };

/** Our pages through the locale-aware Link; a media's t.me / x.com in a new tab; nothing to open → a plain block. */
const FaceLink = ({ href, className, children }: FaceLinkProps) => {
  if (!href) return <div className={className}>{children}</div>;
  if (/^https?:\/\//.test(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
};

type FollowCardProps = {
  item: FollowItem;
  /** Bottom row: «Подписан» + bell, or a full-width «Подписаться» for a suggestion. */
  actions: ReactNode;
  className?: string;
};

/** A «Подписки» tile: avatar (amber ring + LIVE when live), kind line, name, meta line, actions. */
export const FollowCard = ({ item, actions, className }: FollowCardProps) => {
  const t = useTranslations("me.subscriptions");
  const locale = useLocale();
  const now = useNow();
  const name = localName(item, locale);
  const eyebrow = followEyebrow(item);
  const joined = followMeta(item, { now, timeZone: TIME_ZONE, locale })
    .map((m) => t(m.key, m.values))
    .join(" · ");
  const meta = joined.charAt(0).toUpperCase() + joined.slice(1);

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center rounded-tile border border-ink/9 bg-surface px-3 pb-4 pt-5 text-center shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]",
        className,
      )}
    >
      <FaceLink href={item.href} className={cn("flex w-full min-w-0 flex-col items-center rounded-2xl", FOCUS_RING)}>
        <span className="relative">
          <Avatar
            src={item.avatarUrl}
            name={name}
            sizes="72px"
            className={cn("size-[72px] text-lg", item.live && "ring-[3px] ring-live ring-offset-2 ring-offset-surface")}
          />
          {item.live && (
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-live px-1.5 py-0.5 text-2xs font-bold uppercase tracking-[0.1em] text-live-foreground">
              {t("liveBadge")}
            </span>
          )}
        </span>
        <span className="mt-3.5 w-full truncate text-2xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {t(eyebrow.key, eyebrow.values)}
        </span>
        <span className="mt-1 w-full truncate text-15 font-bold">{name}</span>
        <span className="mt-1 h-4 w-full truncate text-xs text-muted-foreground">{meta}</span>
      </FaceLink>
      <div className="mt-4 flex w-full items-center justify-center gap-2">{actions}</div>
    </div>
  );
};
```

```tsx
// web/src/entities/follow/ui/follow-card-skeleton.tsx
import { cn } from "@/lib/utils";

type FollowCardSkeletonProps = { className?: string };

/** A grey FollowCard while the tab loads. */
export const FollowCardSkeleton = ({ className }: FollowCardSkeletonProps) => (
  <div className={cn("flex flex-col items-center rounded-tile border border-ink/9 bg-surface px-3 pb-4 pt-5", className)} aria-hidden>
    <span className="size-[72px] animate-pulse rounded-full bg-surface-2" />
    <span className="mt-3.5 h-2.5 w-16 animate-pulse rounded bg-surface-2" />
    <span className="mt-2 h-4 w-24 animate-pulse rounded bg-surface-2" />
    <span className="mt-2 h-3 w-28 animate-pulse rounded bg-surface-2" />
    <span className="mt-4 h-[34px] w-full animate-pulse rounded-full bg-surface-2" />
  </div>
);
```

```ts
// web/src/entities/follow/index.ts — a followed player / streamer / media as a card. Import from "@/entities/follow" only.
export { FollowCard } from "./ui/follow-card";
export { FollowCardSkeleton } from "./ui/follow-card-skeleton";
export { daysAgo, followEyebrow, followMeta, type FollowText } from "./lib/follow-text";
```

- [ ] **Step 4:** `cd $WT/web && npx vitest run src/entities/follow && npx eslint src/entities/follow && npx tsc --noEmit` — clean. (`$1.8M`: `formatMoney` always formats with `en-US`, so the expectation holds in both locales.)

- [ ] **Step 5: Commit**

```bash
git add web/src/entities/follow
git commit -m "web(follow): карточка подписки"
```

---

### Task 13: Widget `my-subscriptions`

**Files:**
- Create: `web/src/widgets/my-subscriptions/lib/filter.ts`, `lib/filter.test.ts`, `ui/filter-bar.tsx`, `ui/follow-grid.tsx`, `ui/suggestions.tsx`, `ui/my-subscriptions.tsx`, `index.ts`

- [ ] **Step 1: Failing test**

```ts
// web/src/widgets/my-subscriptions/lib/filter.test.ts
import { describe, it, expect } from "vitest";
import type { FollowItem } from "@/types/api";
import { filterFollows, hiddenMore, kindCounts, searchKey } from "./filter";

const f = (kind: FollowItem["kind"], nameEn: string, nameRu: string | null = null): FollowItem => ({
  id: nameEn, kind, targetId: nameEn, slug: nameEn, nameEn, nameRu, avatarUrl: null, href: null, notify: true,
  live: null, platform: null, prizeTotal: null, lastPostAt: null, lastLiveAt: null, hasStream: false,
});
const items = [f("PLAYER", "Ivan Petrov", "Иван Петров"), f("PLAYER", "Fedor Kholz", "Фёдор Хольц"), f("STREAMER", "Lex Veldhuis"), f("MEDIA", "PokerNews")];
const names = (xs: FollowItem[]) => xs.map((x) => x.nameEn);

describe("my subscriptions filter", () => {
  it("counts by kind", () => {
    expect(kindCounts(items)).toEqual({ ALL: 4, PLAYER: 2, STREAMER: 1, MEDIA: 1 });
  });
  it("filters by kind", () => {
    expect(names(filterFollows(items, "STREAMER", ""))).toEqual(["Lex Veldhuis"]);
    expect(filterFollows(items, "ALL", "")).toHaveLength(4);
  });
  it("searches both names, any case, ё = е", () => {
    expect(names(filterFollows(items, "ALL", "федор"))).toEqual(["Fedor Kholz"]);
    expect(names(filterFollows(items, "ALL", "  POKER "))).toEqual(["PokerNews"]);
    expect(names(filterFollows(items, "PLAYER", "иван"))).toEqual(["Ivan Petrov"]);
    expect(filterFollows(items, "MEDIA", "иван")).toEqual([]);
    expect(searchKey(" Ёжик ")).toBe("ежик");
  });
  it("how many cards wait behind «Показать ещё» (6 on mobile, 10 from lg)", () => {
    expect(hiddenMore(14)).toEqual({ mobile: 8, desktop: 4 });
    expect(hiddenMore(8)).toEqual({ mobile: 2, desktop: 0 });
    expect(hiddenMore(5)).toEqual({ mobile: 0, desktop: 0 });
  });
});
```

- [ ] **Step 2:** `cd $WT/web && npx vitest run src/widgets/my-subscriptions` — FAIL.

- [ ] **Step 3: Implement**

```ts
// web/src/widgets/my-subscriptions/lib/filter.ts — chips, search and «Показать ещё» of the «Подписки» tab (client-side).
import type { FollowItem, FollowKind } from "@/types/api";

export type KindFilter = "ALL" | FollowKind;
export const KIND_FILTERS: KindFilter[] = ["ALL", "PLAYER", "STREAMER", "MEDIA"];

/** Cards shown before «Показать ещё»: 6 below lg, 10 from lg. */
export const FIRST_MOBILE = 6;
export const FIRST_DESKTOP = 10;

/** Lower case, ё → е, trimmed: «Фёдор» is found by «федор». */
export const searchKey = (s: string): string => s.trim().toLowerCase().replace(/ё/g, "е");

export const kindCounts = (items: FollowItem[]): Record<KindFilter, number> => ({
  ALL: items.length,
  PLAYER: items.filter((i) => i.kind === "PLAYER").length,
  STREAMER: items.filter((i) => i.kind === "STREAMER").length,
  MEDIA: items.filter((i) => i.kind === "MEDIA").length,
});

export const filterFollows = (items: FollowItem[], kind: KindFilter, query: string): FollowItem[] => {
  const q = searchKey(query);
  return items.filter(
    (i) => (kind === "ALL" || i.kind === kind) && (!q || [i.nameEn, i.nameRu].some((n) => n && searchKey(n).includes(q))),
  );
};

export const hiddenMore = (total: number) => ({
  mobile: Math.max(0, total - FIRST_MOBILE),
  desktop: Math.max(0, total - FIRST_DESKTOP),
});
```

```tsx
// web/src/widgets/my-subscriptions/ui/filter-bar.tsx
"use client";

import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { SearchField } from "@/components/ui/search-field";
import { KIND_FILTERS, type KindFilter } from "../lib/filter";

type FilterBarProps = {
  counts: Record<KindFilter, number>;
  kind: KindFilter;
  onKind: (kind: KindFilter) => void;
  query: string;
  onQuery: (query: string) => void;
};

/** Desktop: chips with counts on the left, search (300px) on the right. Mobile: search first, chips without counts, scrolling. */
export const FilterBar = ({ counts, kind, onKind, query, onQuery }: FilterBarProps) => {
  const t = useTranslations("me.subscriptions");
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto">
        {KIND_FILTERS.map((k) => (
          <Chip key={k} active={kind === k} onClick={() => onKind(k)}>
            {t(`filters.${k}`)}
            <span className="hidden md:inline">· {counts[k]}</span>
          </Chip>
        ))}
      </div>
      <SearchField
        value={query}
        onChange={onQuery}
        placeholder={t("search")}
        className="order-first w-full md:order-none md:w-[300px] md:shrink-0"
      />
    </div>
  );
};
```

```tsx
// web/src/widgets/my-subscriptions/ui/follow-grid.tsx
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { FollowItem } from "@/types/api";
import { FollowCard, FollowCardSkeleton } from "@/entities/follow";
import { FollowButton, NotifyBell, followTarget } from "@/features/subscribe";
import { cn } from "@/lib/utils";
import { FIRST_DESKTOP, FIRST_MOBILE, hiddenMore } from "../lib/filter";

/** 2 columns on a phone, 3 on a tablet, 5 from lg (Doop). */
export const FOLLOW_GRID = "grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-5";

/** Cards past the first 6 (below lg) / 10 (lg) stay hidden until «Показать ещё» — CSS, so SSR and hydration agree. */
const collapsed = (i: number) => (i >= FIRST_DESKTOP ? "hidden" : i >= FIRST_MOBILE ? "hidden lg:flex" : undefined);

const MORE = "cursor-pointer self-center text-sm font-semibold text-brand transition-opacity hover:opacity-80";

type FollowGridProps = { items: FollowItem[] };

export const FollowGrid = ({ items }: FollowGridProps) => {
  const t = useTranslations("me.subscriptions");
  const [expanded, setExpanded] = useState(false);
  const more = hiddenMore(items.length);
  return (
    <>
      <div className={FOLLOW_GRID}>
        {items.map((item, i) => (
          <FollowCard
            key={`${item.kind}:${item.targetId}`}
            item={item}
            className={expanded ? undefined : collapsed(i)}
            actions={
              <>
                <FollowButton target={followTarget(item)} assumeSubscribed className="flex-1" />
                {item.id && <NotifyBell subscriptionId={item.id} notify={item.notify} />}
              </>
            }
          />
        ))}
      </div>
      {!expanded && more.mobile > 0 && (
        <button type="button" className={cn(MORE, "lg:hidden")} onClick={() => setExpanded(true)}>
          {t("showMore", { count: more.mobile })}
        </button>
      )}
      {!expanded && more.desktop > 0 && (
        <button type="button" className={cn(MORE, "hidden lg:block")} onClick={() => setExpanded(true)}>
          {t("showMore", { count: more.desktop })}
        </button>
      )}
    </>
  );
};

/** While the tab loads: as many grey cards as the grid would show. */
export const FollowGridSkeleton = () => (
  <div className={FOLLOW_GRID}>
    {Array.from({ length: FIRST_DESKTOP }, (_, i) => (
      <FollowCardSkeleton key={i} className={collapsed(i)} />
    ))}
  </div>
);
```

```tsx
// web/src/widgets/my-subscriptions/ui/suggestions.tsx
"use client";

import { useTranslations } from "next-intl";
import type { FollowItem } from "@/types/api";
import { FollowCard } from "@/entities/follow";
import { FollowButton, followTarget } from "@/features/subscribe";
import { Link } from "@/i18n/navigation";
import { FOLLOW_GRID } from "./follow-grid";

type SuggestionsProps = {
  items: FollowItem[];
  /** The user follows nobody yet: «Популярное на PokerLife» instead of «Похожи на тех…». */
  fresh: boolean;
};

/** «Вам может понравиться»: 5 cards from lg, 2 below. */
export const Suggestions = ({ items, fresh }: SuggestionsProps) => {
  const t = useTranslations("me.subscriptions");
  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold">{t("suggestTitle")}</h2>
          <p className="mt-1 truncate text-sm text-muted-foreground">{fresh ? t("suggestSubNew") : t("suggestSub")}</p>
        </div>
        <Link href="/players" className="shrink-0 text-sm font-semibold text-brand">
          {t("allPlayers")}
        </Link>
      </div>
      <div className={FOLLOW_GRID}>
        {items.map((item, i) => (
          <FollowCard
            key={`${item.kind}:${item.targetId}`}
            item={item}
            className={i >= 2 ? "hidden lg:flex" : undefined}
            actions={<FollowButton target={followTarget(item)} className="w-full" />}
          />
        ))}
      </div>
    </section>
  );
};
```

```tsx
// web/src/widgets/my-subscriptions/ui/my-subscriptions.tsx
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMyFollows } from "@/features/subscribe";
import { Link } from "@/i18n/navigation";
import { filterFollows, kindCounts, type KindFilter } from "../lib/filter";
import { FilterBar } from "./filter-bar";
import { FollowGrid, FollowGridSkeleton } from "./follow-grid";
import { Suggestions } from "./suggestions";

/** Tab «Подписки»: chips + search over my follows, the grid, then suggestions. */
export const MySubscriptions = () => {
  const t = useTranslations("me.subscriptions");
  const { data, isPending, isError } = useMyFollows();
  const [kind, setKind] = useState<KindFilter>("ALL");
  const [query, setQuery] = useState("");
  const items = data?.items ?? [];
  const shown = filterFollows(items, kind, query);

  const body = isPending ? (
    <FollowGridSkeleton />
  ) : isError ? (
    <p className="text-muted-foreground">{t("error")}</p>
  ) : items.length === 0 ? (
    <p className="text-muted-foreground">
      {t("empty")}{" "}
      <Link href="/players" className="font-semibold text-brand">
        {t("findPlayers")}
      </Link>
    </p>
  ) : shown.length === 0 ? (
    <p className="text-muted-foreground">{t("nothingFound")}</p>
  ) : (
    // a new filter or query starts collapsed again
    <FollowGrid key={`${kind}:${query}`} items={shown} />
  );

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-5">
        <FilterBar counts={kindCounts(items)} kind={kind} onKind={setKind} query={query} onQuery={setQuery} />
        {body}
      </section>
      {data && data.suggestions.length > 0 && <Suggestions items={data.suggestions} fresh={items.length === 0} />}
    </div>
  );
};
```

```ts
// web/src/widgets/my-subscriptions/index.ts
export { MySubscriptions } from "./ui/my-subscriptions";
```

- [ ] **Step 4:** `cd $WT/web && npx vitest run src/widgets/my-subscriptions && npx eslint src/widgets/my-subscriptions && npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/widgets/my-subscriptions
git commit -m "web(me): виджет «Подписки» — фильтры, поиск, сетка, рекомендации"
```

---

### Task 14: The tab and the page

**Files:**
- Modify: `web/src/widgets/me-tabs/lib/tabs.ts`, `web/src/widgets/me-tabs/lib/tabs.test.ts`
- Create: `web/src/app/[locale]/me/subscriptions/page.tsx`

- [ ] **Step 1: Failing test.** In `tabs.test.ts` replace the `it("has the predictions tab", …)` test with:

```ts
  it("has the predictions and subscriptions tabs, both with a badge", () => {
    expect(ME_TABS.map((t) => t.id)).toEqual(["profile", "predictions", "subscriptions"]);
    expect(activeTab("/me/predictions")).toBe("predictions");
    expect(activeTab("/me/subscriptions")).toBe("subscriptions");
    expect(ME_TABS.find((t) => t.id === "subscriptions")?.count).toBe("subscriptions");
  });
```

- [ ] **Step 2:** `cd $WT/web && npx vitest run src/widgets/me-tabs` — FAIL.

- [ ] **Step 3: Implement.** `web/src/widgets/me-tabs/lib/tabs.ts`:

```ts
import type { MyCounts } from "@/types/api";

export type MeTab = {
  id: "profile" | "predictions" | "subscriptions";
  href: "/me" | "/me/predictions" | "/me/subscriptions";
  /** Key of `GET /me/counts` shown as a badge */
  count?: keyof MyCounts;
};

export const ME_TABS: MeTab[] = [
  { id: "profile", href: "/me" },
  { id: "predictions", href: "/me/predictions", count: "predictions" },
  { id: "subscriptions", href: "/me/subscriptions", count: "subscriptions" },
];

/** The longest tab href that prefixes the path; /me as the fallback. */
export const activeTab = (path: string): MeTab["id"] =>
  [...ME_TABS].sort((a, b) => b.href.length - a.href.length).find((t) => path === t.href || path.startsWith(`${t.href}/`))?.id ?? "profile";
```

(`me-tabs.tsx` already renders `t(tab.id)` and the badge from `useMyCounts()`; `me.tabs.subscriptions` exists.)

```tsx
// web/src/app/[locale]/me/subscriptions/page.tsx
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MySubscriptions } from "@/widgets/my-subscriptions";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "me" });
  return { title: t("tabs.subscriptions"), robots: { index: false, follow: false } };
}

export default async function MySubscriptionsPage({ params }: Props) {
  setRequestLocale((await params).locale);
  return <MySubscriptions />;
}
```

(noindex like `/me` and `/me/predictions`: the `/me` layout also sets it; a guest sees the layout's sign-in prompt.)

- [ ] **Step 4:** `cd $WT/web && npx vitest run src/widgets/me-tabs && npx eslint src/widgets/me-tabs "src/app/[locale]/me" && npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/widgets/me-tabs "web/src/app/[locale]/me/subscriptions"
git commit -m "web(me): вкладка «Подписки»"
```

---

### Task 15: End-to-end check

- [ ] **Step 1:** `cd $WT/api && npx vitest run && npx tsc --noEmit`; then `cd $WT/web && rm -rf .next && npx vitest run && npx eslint src && npx tsc --noEmit` — all green.
- [ ] **Step 2:** Run the API with `cd $WT/api && PORT=4001 npm run dev` and web with `cd $WT/web && NEXT_PUBLIC_API_URL=http://localhost:4001 npx next dev --webpack -p 3000`. Sign in with Google at `localhost:3000`. To get data:
  - Follow a few players on `/players`, a media source with the bell on a feed card, and a channel **without** a player on its `/streams/<slug>` page. To find one, run `docker exec pokerlife_postgres_dev psql "<DATABASE_URL from api/.env, host part as inside the container>" -c 'SELECT slug FROM "Stream" WHERE "playerId" IS NULL AND active LIMIT 5'`, or just look for a tournament channel on `/streams`.
  - The stream page of a channel **with** a player shows no new button; its sidebar player card keeps «Подписаться».
- [ ] **Step 3: `/me/subscriptions` at desktop 1280** — compare with the Doop frame «Мой профиль — подписки (desktop)».
  - Tabs read «Профиль / Мои прогнозы [n] / Подписки [N]», with N = the number of cards.
  - Chips read «Все · N / Игроки · n / Стримеры · n / Медиа · n», with the search field on the right.
  - The grid has 5 columns and live cards come first (amber ring + LIVE, «В эфире · N зрителей»).
  - A player shows «$1.8M призовых · пост сегодня».
  - Turning a bell off makes the line read «Уведомления выключены» at once, and it survives a reload.
  - «Подписан» → «Подписаться», then the card disappears and the badge drops by 1.
  - With more than 10 cards, «Показать ещё N» appears.
  - Search finds «Фёдор» by «федор».
  - «Вам может понравиться» shows 5 cards that are not followed; «Подписаться» on one moves it into the grid after the refetch.
  - A user with no subscriptions sees the empty line + «Найти игроков →», plus suggestions under «Популярное на PokerLife».
  - While loading, skeleton cards show (throttle the network to see them).
- [ ] **Step 4: 390px** — use the iframe trick from «Working directory and conventions», then run `git checkout web/next.config.ts`.
  - Search comes first, then chips without counts, which scroll sideways inside their row.
  - The grid has 2 columns, with «Показать ещё N» after 6 cards and 2 suggestion cards.
  - A long name («Александра Константинова») truncates.
  - The page never scrolls sideways: in the iframe's console, `document.documentElement.scrollWidth <= 390`.
- [ ] **Step 5:** `git status` — only intended files; `next.config.ts` restored; no `node_modules` symlinks or `.env*` staged. Push `feat/my-profile-3` and open the PR: `https://github.com/alexlexan/pokerlife/compare/main...feat/my-profile-3?expand=1`.
