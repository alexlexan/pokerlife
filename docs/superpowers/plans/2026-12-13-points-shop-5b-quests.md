# Points shop 5b — Quests behind the «Взять» button — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Six achievements count site activity, but only for users who opt in. They are «Читатель», «Зритель», «Болельщик», «Ночная сессия», «Все правила» and «Словарь». A signed-in user presses «Взять» on the card, and from that moment the site sends activity marks for that quest. Each mark is a news post read to the end, a stream watched, a day of live coverage, a night at a final table, a rules page or a glossary term. Tiers pay points through the 5a ledger. The card shows «N / M» with an «Отказаться» link. The post, stream, rules or term page shows a one-line plate «Засчитано в «Читатель» · 12 / 20». A seventh card, «Микс-игрок», is shown as «скоро».

**Architecture:** Part 5b of the points roadmap (`docs/superpowers/plans/2026-12-12-points-shop-roadmap.md`, row «5b»). It builds on 5a (`2026-12-13-points-shop-5a-achievements.md`, merged): same catalog, `UserAchievement` rows, `applyUpdates` (ledger reason `ACHIEVEMENT`, key `ach:<user>:<key>:<tier>`), medal, DTO, routes, web entity and widget. Design: Doop `dcNNcTIh2C` (desktop) and `whC6hHSmBT` (mobile), canvas `xokAQoqFkI`.
- **Catalog:** 7 new entries. Six carry `quest: true` and one carries `soon: true` («Микс-игрок»). A new section `SITE` «Сайт и серии» comes before «Особые». `total` / `TOTAL_POINTS` leave out `soon` entries, so the page says «Получено N из 26».
- **State:** `UserAchievement.takenAt` (null = not taken, dropped or finished) plus a per-day cap counter (`markDay`, `markCount`) on the same row. A new dedupe table `UserQuestRef (userId, key, ref)` (primary key) holds the refs already counted. It is written only while the quest is taken and not finished, and cleared when the quest reaches its last tier.
- **API:** `GET /me/quests` (my taken quests, light) and `POST /me/quests/:key/take|drop`. `POST /me/quests/marks {items:[{key, ref}]}` (≤ 20) checks every ref on the server (in-memory live snapshot, static learn lists, batched primary-key read for posts), takes the night hour and the MSK date from the server clock, dedupes, caps per day, then calls `applyUpdates`. `GET /me/achievements` rows get `taken`.
- **Web (FSD):** `entities/achievement` gets `questState`, `myQuestsQuery` and `useMyQuests`. `features/take-quest` holds the «Взять» / «Отказаться» buttons. `features/quest-marks` holds a pure tested queue, dwell and targets, a localStorage retry queue flushed by a timer and on the next visit, the `<QuestTrack>` tracker and the `<QuestPlate>`, plus a global `<QuestMarksFlusher>` in the locale layout. Trackers go on the post page and the post modal (desktop and mobile), `/streams/[slug]`, the festival page `/events/[slug]`, `/learn/[game]` and `/learn/glossary/[term]`.

**Tech Stack:** Prisma 7 (migration `20261219120000_quests`), Express 5, zod contracts → `web/src/types/contracts.d.ts`, vitest + `api/test/fakePrisma.ts`; Next.js 16, TanStack Query, next-auth session, next-intl; fluent-emoji SVGs (MIT).

---

## Owner amendments 2026-12-13 (override everything below)

- **«Читатель» counts only posts from the news feed** — the posts the main news feed (home / news list) shows, with the same filter the feed query uses (find it in `api/src/routes/posts.ts` and reuse it as one predicate, e.g. `isNewsFeedPost`); not posts that appear only on player/channel pages or elsewhere. The ref check enforces it server-side; the tracker runs on the post page and in the feed modal only for such posts (the client can know from the post data; the server re-checks).
- **Daily limits must be understandable to users:**
  - every quest card shows its limit in the description tail, e.g. «Дочитай новости до конца · до 30 в день»;
  - while a quest is taken, the card shows today's count next to progress when the day has marks («сегодня 12 / 30»); when the cap is reached the card says «На сегодня всё — завтра можно продолжить» (muted) and the plate on the page says «Лимит на сегодня — завтра можно продолжить» instead of the counter;
  - the API returns `today` and `dailyCap` per taken quest (from `markDay` / `markCount`) so the web never guesses; a mark rejected by the cap gets the final status `capped`;
  - a short note under the page lead: «У заданий с «Взять» есть дневной лимит — чтобы их делали, а не накручивали»;
  - RU + EN.
- **Open questions answered** (owner accepted the recommendations): 1) only news-feed posts (above); 2) «Словарь» = term page, 5 s; 3) «Ночная сессия» = any live stream / live-coverage festival page 02:00–06:00 UTC (was MSK; 2026-12-13 owner: UTC everywhere); 4) «Зритель» counts each broadcast (channel + start); 5) caps reader 30, viewer 6, fan-live 3, night 1, rules 10, glossary 40; 6) the server clock decides — a late night mark doesn't count.
- **Layout:** pages and cards per Doop `dcNNcTIh2C` (desktop 1280, real layout) and `whC6hHSmBT` (mobile 390); check responsive widths 390/640/768/900/1024/1280 like 5a's final pass.

---

## Decisions (keep them)

- **2026-12-13 owner: UTC everywhere.** The site is international: every time rule of achievements and quests is UTC, like the daily bonus day — day boundaries (daily caps `markDay`, «Болельщик» days, «Ранняя пташка» dates, «Год с нами» dates and its 7-day window, «Весь сезон» year, «Чемпион месяца» month, the client queue day), the hours («Ранняя пташка» before 08:00 UTC, «Ночная сессия» 02:00–06:00 UTC) and the daily job (00:10 UTC). Texts say «UTC». The code listings in the tasks below predate this and still show MSK; the code is the source.

**Scope and catalog**

| # | key | section | RU / EN title | rule | tiers → points | icon |
|---|---|---|---|---|---|---|
| 11 | `night-session` | REGULARITY | Ночная сессия / Night session | 5 min on a live stream page or a live-coverage festival page between 02:00 and 06:00 UTC; one per UTC date | 1 → 10 | `owl` |
| 14 | `all-rules` | LEARNING | Все правила / All the rules | a game rules page `/learn/<game>` ≥ 20 s; each game once | 3/10/20 → 10/20/40 (20 = `GAME_SLUGS.length`) | `books` |
| 15 | `glossary` | LEARNING | Словарь / Glossary | a term page `/learn/glossary/<term>` ≥ 5 s; each term once | 20/100 → 10/30 | `magnifying-glass-tilted-left` |
| 16 | `mix-player` | LEARNING | Микс-игрок / Mixed games player | **soon**: no button, no tracking, not in the totals | 3 → 80 | `joker` |
| 23 | `reader` | SITE | Читатель / Reader | a published post: its end visible + ≥ 15 s visible on the post (page or modal); each post once | 20/100/500 → 10/20/40 | `newspaper` |
| 24 | `viewer` | SITE | Зритель / Viewer | a live stream page visible ≥ 2 min; each broadcast (channel + `startedAt`) once | 5/25 → 10/30 | `television` |
| 25 | `fan-live` | SITE | Болельщик / Supporter | a festival page with live coverage on (and ONGOING) visible ≥ 1 min on 3 consecutive UTC dates of the same festival | 1 → 20 | `popcorn` |

- Section order: Прогнозы, Регулярность, Обучение, Сообщество, **Сайт и серии** (`SITE`, new), Особые. Notes: «Обучение» = «квизы, правила, словарь» (short «квизы, словарь»), «Сайт и серии» = «читать, смотреть, болеть» (short «читать, смотреть»).
- Points: 4 090 (5a) + 250 = **4 340**. Counted achievements: **26** («Получено N из 26»). The catalog has 27 entries.
- «Все правила» «all» = **20**: `web/src/content/learn/registry.ts` `GAME_SLUGS` has 20 games. `hand-rankings` is a guide, not a game. A test ties the threshold to the list.
- «Словарь» counts **term pages only**. The glossary index shows every definition inline, so there is no expandable card to count, and counting the index would let one visit farm 100 terms.

**«Взять»**
- The card shows «Взять» (accent pill) when the quest is not taken and not finished. When it is taken, the card shows «N / M» plus a small «Отказаться» link and gets an accent border (design `.a.on`). At the last tier it shows «✓ получено» and no button. «Микс-игрок» shows a muted «скоро». A guest pressing «Взять» goes to sign-in.
- Taking sets `takenAt = now` (an already-taken quest keeps its earlier `takenAt`). Dropping sets `takenAt = null`. Progress and tier are never touched: taking the quest again continues the count. A tier reached is kept forever and the quest goes on to the next one.
- Reaching the last tier **finishes** the quest in the same transaction: `takenAt = null` and its `UserQuestRef` rows are deleted, since nothing will be counted again. «Взять» on a finished quest → 409 `finished`.
- No limit on how many quests are taken. Taking calls `ensureAchievements` first (5a backfill), because marks need `achievementsAt` (the 5a lock rule).
- Lead text: «… Задания с пометкой <chip>Взять</chip> считаются только после нажатия.»

**Storage (why it lives on `UserAchievement`)**
- `takenAt DateTime?` on `UserAchievement`: the quest already has exactly one row per user for its progress. `GET /me/achievements` already reads those rows, so `taken` comes for free, and «Отказаться» = null keeps the progress on the same row. A separate «taken» table would need a second read on every mark and every page load, for the same cardinality.
- `markDay Int` (UTC date as `yyyymmdd`) and `markCount Int`: the daily cap. They are read in the same row read the mark already does, so the cap costs no `count(*)` query.
- `UserQuestRef (userId, key, ref, createdAt)`, `@@id([userId, key, ref])`, FK cascade: one row per counted ref. It is the server-side dedupe (`INSERT … ON CONFLICT DO NOTHING RETURNING`), and for «Болельщик» the previous days are looked up by the same primary key. `createdAt` is kept for audits of suspicious farming. No other index.

**Marks**
- Plain `fetch` to `POST /me/quests/marks` with `{items: [{key, ref}]}` (1–20 items; `ref` ≤ 80 chars, `[A-Za-z0-9:_-]`). Refs: post id, stream id, festival id, game slug, term slug; night: `s:<streamId>` or `f:<festivalId>`.
- **No `navigator.sendBeacon`, no unload handlers.** The localStorage queue `pl:quest-marks:<session user id>` is flushed at once after a mark (event), every 20 s while the tab is visible, and on the next page load. Pending marks older than 3 days are dropped. The queue keeps ≤ 100 pending.
- Client dedupe: the queue keeps the `key|ref` ids sent today (UTC date), so a reread or reload never resends. Server dedupe: the table. Every server status is final (the client never retries an answered mark) except `too_fast`: that mark stays pending with `after = now + max(20 s, retryIn)` and is resent by a later timer flush (never by the flush right after a new mark). Only a network error, 401, 429 or 5xx leaves the batch pending. A 400 or 403 drops it.
- Only taken quests are tracked. The tracker reads `GET /me/quests` (staleTime 5 min, no refetch on focus). Guests, and users who haven't taken that quest, send nothing.
- **Server statuses:** `counted`, `duplicate`, `capped`, `too_fast` (pace, below; retry later), `not_taken`, `finished`, `invalid` (unknown key or ref, unpublished post), `not_live`, `not_night`. Results carry `progress`, `target` (next tier's threshold, or the last), `tier`, `points` (points credited by this batch), `retryIn` (too_fast: seconds to the next slot).
- **Daily caps (per user per quest per UTC date):** reader 30, viewer 6, fan-live 3, night-session 1, all-rules 10, glossary 40. They sit far above real reading and watching and well below scripted farming.
- **The server decides time:** «Ночная сессия» is accepted only when the server's UTC hour is 02–05. «Болельщик» uses the server's UTC date. A mark queued before 06:00 and flushed later is `not_night`. That is rare, because a mark is flushed at once.
- **Ref checks, cheap:**
  - Live streams (`isLive && active`, with `startedAt`) and live-coverage festivals (`liveCoverage` and phase ONGOING via `lib/phase.ts`) come from one 60-second in-memory snapshot per process: 2 queries a minute in total, not per request.
  - Posts: `findMany({ id in, published })` by primary key, behind a 10-minute positive cache (≤ 20 000 ids).
  - Games and terms: a static list `api/src/lib/quests/learn-refs.ts` generated from the web content. A web test fails when the two drift and rewrites the file with `UPDATE_LEARN_REFS=1`.
- **Dwell = server pace (amendment 2026-12-13, anti-script):** the numbers live in the catalog next to `dailyCap` (`dwellSec`: reader 15, viewer 120, fan-live 60, night 300, rules 20, glossary 5); `GET /me/quests` returns `dwellSec` and the tracker waits exactly that. The server keeps a token bucket per user per quest in one column, `UserAchievement.paceAt` (migration `20261220120000_quest_pace`): one mark slot per `dwellSec` of wall time, at most 3 banked (an honest offline queue still counts); the first «Взять» starts it empty (amendment: no slot, so a script can't take «Ночная сессия» at 02:00 and mark at once; the first mark of any quest needs one full dwell after the take, which the tracker waits anyway), and drop/take never reset it. A counted mark spends a slot; without one the mark is `too_fast`. Duplicates, invalid and capped marks spend nothing. So a script can't beat a person's pace: e.g. 40 glossary marks need ≥ 37 × 5 s. Night and fan-live keep their own rules on top. Per-IP sanity limit for marks: 300 batches/min (`clientIp`).
- **Dwell on the client** (seconds from the server, see above): reading = the bottom sentinel was visible + ≥ 15 s visible on the post. Stream = page visible ≥ 2 min while `isLive`. Live coverage = festival page (ONGOING) ≥ 1 min. Night = a live stream page or an ONGOING festival page ≥ 5 min when the local MSK hour is 02–05. Rules = 20 s. Term = 5 s. Time counts only while `document.visibilityState === "visible"`. A tick gap over 5 s (sleep, a throttled tab) adds nothing. The server also checks that refs exist and are live, the night hour, dedupe, daily caps and bans, so a forged client can at most reach the caps of quests it took.
- Banned users: `POST /me/quests/*` → 403 `banned`. `lockForAchievements` refuses them anyway.
- Rate limits (`createRateLimiter` from `lib/feedback.ts`, keyed by user id): marks 20 requests/min, take/drop 30/hour.

**Plate**
- `<QuestPlate>` shows one small line at the bottom of the post (page and modal), stream, festival, rules or term page: «✓ Засчитано в «Читатель» · 12 / 20» (+ « · +10 очков» when a tier came). It appears only after the server answered `counted` for this page's mark, so only for users who took the quest. Nothing is shown for any other status.

**Points**
- Through `applyUpdates` (5a) only: `add: n` for counters, `set: 1` for «Ночная сессия» and «Болельщик» (streak ≥ 3). It writes ledger reason `ACHIEVEMENT`, key `ach:<user>:<key>:<tier>`, and gives the inviter no share. `applyUpdates` throws on a `soon` key.

**Migration:** additive (three columns with defaults or null, one table). Folder `20261219120000_quests`: hand-picked future timestamp, newest today is `20261218120000_achievements`.

---

## Working directory and conventions

- Worktree: `$WT=/Users/aleks/Documents/PokerLife-quests`, branch `feat/quests` from `origin/main` a38b0337. Never touch `/Users/aleks/Documents/PokerLife`: the newsroom runs use it.
- Dependencies: if `api/node_modules` / `web/node_modules` are missing, symlink them from the main copy (`ln -s /Users/aleks/Documents/PokerLife/api/node_modules $WT/api/node_modules`, same for web). The main copy does not change.
- Env files: if `api/.env` / `web/.env.local` are missing, `cp` them from the main copy. Never open, print or commit them.
- Commits: stage files by name. Each commit message ends with a blank line + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.
- API checks: `cd $WT/api && npx vitest run <files> && npx tsc --noEmit`. After contract changes run `npm run contracts` (it writes `web/src/types/contracts.d.ts`; commit it).
- Web checks: `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint`.
- FSD per `web/AGENTS.md`: shared → entities → features → widgets → app. Slices of one layer never import each other; import a slice through its `index.ts`. Components are arrow components with a named `type XProps`; a `.tsx` stays ≤ 200 lines. Legacy `src/components` may import slices through their `index.ts`.
- Route tests use `api/test/fakePrisma.ts` (fixtures per `model.method`, `where` ignored, `select` projected: a fixture row must have every selected column). `$queryRaw` gets `(sqlText, values)`, `$executeRaw` gets `{ sql, values }`, and `$transaction(fn)` runs `fn(db)`. When a route calls a service, mock the service module in the route test and assert the call.

## File structure

API
- Modify `api/prisma/schema.prisma`; create `api/prisma/migrations/20261219120000_quests/migration.sql`.
- Modify `api/src/lib/achievements/catalog.ts` (+ test): 7 entries, `SITE`, `quest` / `soon`, `QUEST_KEYS`, `COUNTED`.
- Modify `api/src/lib/achievements/progress.ts` (+ test): refuse `soon`.
- Modify `api/src/lib/achievements/dto.ts`, `api/src/routes/me-achievements.ts` (+ test), `api/src/routes/achievements.test.ts`, `api/src/contracts/achievements.ts`.
- Create `api/src/lib/quests/learn-refs.ts` (generated by the web test).
- Create `api/src/lib/quests/rules.ts` (+ test): pure (caps, night, dedupe refs, streak, target).
- Create `api/src/lib/quests/refs.ts` (+ test): live snapshot, post cache, `refContext`.
- Create `api/src/lib/quests/take.ts` (+ test): `setQuestTaken`.
- Create `api/src/lib/quests/marks.ts` (+ test): `applyMarks`, `applyMarksTx`.
- Create `api/src/contracts/quests.ts`; modify `api/src/contracts/index.ts`, `api/test/contractFixtures.ts` (if it breaks).
- Create `api/src/routes/me-quests.ts` (+ test); modify `api/src/routes/me.ts` (mount).

Web
- Create `web/public/icons/achievements/{owl,books,magnifying-glass-tilted-left,joker,newspaper,television,popcorn}.svg`.
- Create `web/src/content/learn/quest-refs.test.ts`.
- Modify `web/src/types/api.ts`, `web/messages/ru.json`, `web/messages/en.json`.
- Modify `web/src/entities/achievement/{index.ts, api/queries.ts, api/use-achievements.ts, lib/achievement.ts, lib/achievement.test.ts}`.
- Create `web/src/features/take-quest/{index.ts, model/use-toggle-quest.ts, ui/take-quest-button.tsx, ui/drop-quest-link.tsx}`.
- Modify `web/src/widgets/achievements/ui/{achievement-card.tsx, achievements-header.tsx}`; create `web/src/widgets/achievements/ui/quest-side.tsx`.
- Create `web/src/features/quest-marks/{index.ts, lib/targets.ts, lib/targets.test.ts, model/queue.ts, model/queue.test.ts, model/dwell.ts, model/dwell.test.ts, model/store.ts, model/use-quest-flusher.ts, model/use-quest-track.ts, ui/quest-track.tsx, ui/quest-plate.tsx, ui/quest-marks-flusher.tsx}`.
- Modify `web/src/app/[locale]/layout.tsx`, `web/src/app/[locale]/posts/[slug]/post-page-view.tsx`, `web/src/widgets/post-modal/ui/{post-sheet-desktop.tsx, post-sheet-mobile.tsx}`, `web/src/app/[locale]/streams/[slug]/page.tsx`, `web/src/app/[locale]/events/[slug]/page.tsx`, `web/src/app/[locale]/learn/[game]/page.tsx`, `web/src/app/[locale]/learn/glossary/[term]/page.tsx`.

---

### Task 1: Schema and migration

**Files:**
- Modify: `api/prisma/schema.prisma`
- Create: `api/prisma/migrations/20261219120000_quests/migration.sql`

- [ ] **Step 1: Schema.** In `model UserAchievement`, after `tierAt`:

```prisma
  /// Quests (catalog `quest: true`): when the user pressed «Взять»; null = not taken, dropped («Отказаться») or finished
  /// (last tier reached). Marks count only while set (lib/quests/marks.ts).
  takenAt   DateTime?
  /// Quests: the MSK date (yyyymmdd) `markCount` belongs to — the per-day cap (lib/quests/rules.ts DAILY_CAP).
  markDay   Int       @default(0)
  /// Quests: marks counted on `markDay`.
  markCount Int       @default(0)
```

In `model User`, after `achievements   UserAchievement[]`: `questRefs      UserQuestRef[]`. New model after `UserAchievement`:

```prisma
/// Refs already counted for a taken quest (lib/quests/marks.ts): the server-side dedupe. Written only while the quest is
/// taken and not finished; deleted when it reaches its last tier. ref: post id | <streamId>@<startedAt ms> |
/// <festivalId>:<YYYY-MM-DD> | <YYYY-MM-DD> (night) | game slug | term slug.
model UserQuestRef {
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  key       String
  ref       String
  createdAt DateTime @default(now())

  @@id([userId, key, ref])
}
```

- [ ] **Step 2: Migration SQL.** `api/prisma/migrations/20261219120000_quests/migration.sql`:

```sql
-- AlterTable
ALTER TABLE "UserAchievement" ADD COLUMN     "markCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "markDay" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "takenAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "UserQuestRef" (
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserQuestRef_pkey" PRIMARY KEY ("userId","key","ref")
);

-- AddForeignKey
ALTER TABLE "UserQuestRef" ADD CONSTRAINT "UserQuestRef_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

- [ ] **Step 3: Check it matches Prisma.** Run `cd $WT && docker compose -f docker-compose.dev.yml up -d && cd api && npx prisma migrate deploy && npx prisma migrate dev --create-only --name check`. The CLI reads `api/.env` itself; don't open it. It must report «Already in sync». If it creates a `*_check` folder instead, compare that SQL with the file above, fix the file, delete the folder and repeat. Then run `npx prisma generate`.

- [ ] **Step 4: Types.** Run `npx tsc --noEmit` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/20261219120000_quests/migration.sql
git commit -m "api: схема заданий — UserAchievement.takenAt и дневной счётчик, UserQuestRef"
```

---

### Task 2: Catalog — 6 quests, «Микс-игрок» soon, section «Сайт и серии»

**Files:**
- Modify: `api/src/lib/achievements/catalog.ts`, `catalog.test.ts`, `progress.ts`, `progress.test.ts`, `dto.ts`
- Modify: `api/src/contracts/achievements.ts`, `api/src/routes/me-achievements.ts`, `me-achievements.test.ts`, `api/src/routes/achievements.test.ts`

- [ ] **Step 1: Update the failing tests.** In `catalog.test.ts`, replace the first three `it` blocks and the «looks up by key» block:

```ts
  it("has the 27 entries of the design (20 of 5a, 6 quests, «Микс-игрок» soon), design numbering", () => {
    expect(ACHIEVEMENTS).toHaveLength(27);
    expect(ACHIEVEMENTS.map((a) => a.number)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(27);
    expect(COUNTED).toHaveLength(26);
  });
  it("keeps the design's thresholds and points", () => {
    const tiers = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a.tiers.map((t) => [t.threshold, t.points])]));
    expect(tiers).toEqual({
      "first-stake": [[1, 20]], bullseye: [[10, 40], [50, 100], [200, 300]], sniper: [[3, 40], [5, 120], [10, 400]],
      "against-crowd": [[1, 80]], "big-stake": [[1, 60]], "whole-festival": [[1, 100]],
      "month-champion": [[1, 40], [2, 100], [3, 300]], "whole-season": [[5, 120]],
      regular: [[7, 20], [30, 80], [100, 300]], "early-bird": [[5, 30]], "night-session": [[1, 10]], anniversary: [[1, 200]],
      "quiz-master": [[1, 20]], "all-rules": [[3, 10], [10, 20], [20, 40]], glossary: [[20, 10], [100, 30]], "mix-player": [[3, 80]],
      "first-word": [[1, 10]], soul: [[10, 20], [100, 80], [1000, 240]], recruiter: [[1, 40], [5, 160], [20, 500]],
      fan: [[10, 20]], insider: [[3, 30]], bughunter: [[1, 60], [5, 200]],
      reader: [[20, 10], [100, 20], [500, 40]], viewer: [[5, 10], [25, 30]], "fan-live": [[1, 20]],
      "first-1000": [[1, 60]], "run-good": [[1, 200]],
    });
    expect(TOTAL_POINTS).toBe(4340); // «Микс-игрок» (soon) is not counted
  });
  it("orders sections as the design and keeps catalog order inside them", () => {
    expect(SECTIONS).toEqual(["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SITE", "SPECIAL"]);
    const order = ACHIEVEMENTS.map((a) => SECTIONS.indexOf(a.section));
    expect(order).toEqual([...order].sort((x, y) => x - y));
  });
```

and add:

```ts
  it("six quests behind «Взять», one soon", () => {
    expect(QUEST_KEYS).toEqual(["night-session", "all-rules", "glossary", "reader", "viewer", "fan-live"]);
    expect(ACHIEVEMENTS.filter((a) => a.soon).map((a) => a.key)).toEqual(["mix-player"]);
    expect(ACHIEVEMENTS.filter((a) => a.section === "SITE").map((a) => a.key)).toEqual(["reader", "viewer", "fan-live"]);
    expect(Object.fromEntries(ACHIEVEMENTS.filter((a) => a.quest || a.soon).map((a) => [a.key, a.icon]))).toEqual({
      "night-session": "owl", "all-rules": "books", glossary: "magnifying-glass-tilted-left", "mix-player": "joker",
      reader: "newspaper", viewer: "television", "fan-live": "popcorn",
    });
  });
  it("looks up by key", () => {
    expect(achievementByKey("goat")).toBeUndefined();
    expect(achievementByKey("soul")?.number).toBe(18);
    expect(achievementByKey("night-session")?.number).toBe(11);
    expect(maxTier(achievementByKey("bughunter")!)).toBe(2);
  });
```

Also add `COUNTED, QUEST_KEYS` to the test's import.

In `progress.test.ts`, change the last test to:

```ts
  it("throws on a key that is not in the catalog, or not earnable yet", async () => {
    await expect(applyUpdates(db().tx, "u1", [{ key: "goat", set: 1 }], now)).rejects.toThrow(/unknown achievement/);
    await expect(applyUpdates(db().tx, "u1", [{ key: "mix-player", set: 3 }], now)).rejects.toThrow(/not earnable/);
  });
```

In `routes/achievements.test.ts`, the first test becomes «lists 27, counts 26»:

```ts
    expect(body.total).toBe(26);
    expect(body.items).toHaveLength(27);
    expect(body.totalPoints).toBe(4340);
    expect(body.sections).toEqual(["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SITE", "SPECIAL"]);
    expect(body.items.find((i) => i.key === "reader")).toMatchObject({ quest: true, soon: false, section: "SITE" });
    expect(body.items.find((i) => i.key === "mix-player")).toMatchObject({ quest: false, soon: true });
```

In `me-achievements.test.ts`:
- every `userAchievement.findMany` fixture row gets `takenAt: null`;
- the `night-session` row (now in the catalog) becomes `{ key: "goat", …, takenAt: null }` with the comment «not in the catalog: dropped»;
- the `items[0]` equality gets `taken: false`;
- new test:

```ts
  it("a taken quest says so", async () => {
    const r = await call({ "userAchievement.findMany": [{ key: "reader", progress: 12, current: 0, tier: 0, tierAt: null, takenAt: new Date() }] }, "/me/achievements");
    expect(r.body.items[0]).toMatchObject({ key: "reader", progress: 12, taken: true, medal: "locked" });
  });
```

Run `cd $WT/api && npx vitest run src/lib/achievements src/routes/achievements.test.ts src/routes/me-achievements.test.ts` → FAIL.

- [ ] **Step 2: Catalog.** In `catalog.ts`:
  - `AchievementSection` gets `"SITE"`: `"PREDICTIONS" | "REGULARITY" | "LEARNING" | "COMMUNITY" | "SITE" | "SPECIAL"`, and `SECTIONS` the same order.
  - `Achievement` gets:

```ts
  /** an opt-in quest: counted only after «Взять» (lib/quests) */
  quest?: boolean;
  /** shown as «скоро»: no button, no progress, not in the totals */
  soon?: boolean;
```

  - Update the file's header comment to: `// … every achievement of the design (27; #28 GOAT is hidden). 5a: computed from stored data; 5b: opt-in quests (quest: true) counted from activity marks (lib/quests); «Микс-игрок» soon.`
  - Insert entries in catalog order. After `early-bird`:

```ts
  { key: "night-session", number: 11, section: "REGULARITY", title: "Ночная сессия", titleEn: "Night session",
    description: "Следи за финалкой онлайн после 2:00 МСК", descriptionEn: "Follow a final table online after 2 a.m. Moscow time",
    tiers: [t(1, 10)], icon: "owl", rarity: "standard", quest: true },
```

  after `quiz-master`:

```ts
  { key: "all-rules", number: 14, section: "LEARNING", title: "Все правила", titleEn: "All the rules",
    description: "Прочитай правила разных игр", descriptionEn: "Read the rules of different games",
    tiers: [t(3, 10), t(10, 20), t(20, 40)], icon: "books", rarity: "standard", quest: true },
  { key: "glossary", number: 15, section: "LEARNING", title: "Словарь", titleEn: "Glossary",
    description: "Открывай термины в словаре", descriptionEn: "Open terms in the glossary",
    tiers: [t(20, 10), t(100, 30)], icon: "magnifying-glass-tilted-left", rarity: "standard", quest: true },
  { key: "mix-player", number: 16, section: "LEARNING", title: "Микс-игрок", titleEn: "Mixed games player",
    description: "Пройди квизы по трём разным играм", descriptionEn: "Pass quizzes on three different games",
    tiers: [t(3, 80)], icon: "joker", rarity: "standard", soon: true },
```

  after `bughunter` (a `// Сайт и серии` comment first):

```ts
  // Сайт и серии
  { key: "reader", number: 23, section: "SITE", title: "Читатель", titleEn: "Reader",
    description: "Дочитай новости до конца", descriptionEn: "Read news posts to the end",
    tiers: [t(20, 10), t(100, 20), t(500, 40)], icon: "newspaper", rarity: "standard", quest: true },
  { key: "viewer", number: 24, section: "SITE", title: "Зритель", titleEn: "Viewer",
    description: "Смотри стримы на сайте", descriptionEn: "Watch streams on the site",
    tiers: [t(5, 10), t(25, 30)], icon: "television", rarity: "standard", quest: true },
  { key: "fan-live", number: 25, section: "SITE", title: "Болельщик", titleEn: "Supporter",
    description: "Следи за live-освещением серии три дня подряд", descriptionEn: "Follow a series' live coverage three days in a row",
    tiers: [t(1, 20)], icon: "popcorn", rarity: "standard", quest: true },
```

  - Replace the tail lookups with:

```ts
const BY_KEY = new Map(ACHIEVEMENTS.map((a) => [a.key, a]));
export const achievementByKey = (key: string): Achievement | undefined => BY_KEY.get(key);
export const maxTier = (a: Pick<Achievement, "tiers">): number => a.tiers.length;
/** Earnable now (everything but «скоро»): the page's «Получено N из M» and the points total. */
export const COUNTED: readonly Achievement[] = ACHIEVEMENTS.filter((a) => !a.soon);
/** Opt-in quests, catalog order. */
export const QUEST_KEYS: readonly string[] = ACHIEVEMENTS.filter((a) => a.quest).map((a) => a.key);
export const TOTAL_POINTS = COUNTED.reduce((s, a) => s + a.tiers.reduce((n, x) => n + x.points, 0), 0);
```

- [ ] **Step 3: `progress.ts`.** In `applyUpdates`, right after the `if (!a) throw …` line:

```ts
    if (a.soon) throw new Error(`applyUpdates: ${u.key} is not earnable yet`);
```

- [ ] **Step 4: DTO and route.** `dto.ts`:
  - `achievementDto` adds `quest: !!a.quest, soon: !!a.soon,` after `secret`;
  - `catalogDto().total` becomes `COUNTED.length` (import `COUNTED`);
  - `StoredRow` gains `takenAt: Date | null`;
  - `myRowDto` adds `taken: r.takenAt !== null,` after `tier`.

  In `me-achievements.ts`, the `findMany` select adds `takenAt: true`.

  `contracts/achievements.ts`:
  - `achievementSectionSchema` gets `"SITE"` before `"SPECIAL"`;
  - `achievementSchema` gets `quest: z.boolean().describe("Opt-in quest: counted only after «Взять»"), soon: z.boolean().describe("«скоро»: not earnable yet, not in total"),`;
  - `achievementsSchema.total` gets `.describe("Earnable achievements (soon ones excluded)")`;
  - `myAchievementSchema` gets `taken: z.boolean().describe("Quest taken («Взять» pressed, not dropped or finished)"),` after `tier`.

- [ ] **Step 5: Run.** Run `npx vitest run src/lib/achievements src/routes && npx tsc --noEmit` → PASS. Fix every other fixture that now misses `takenAt` (fakePrisma names the missing key). Then run `npm run contracts` and `cd $WT/web && npx tsc --noEmit`. Where a web fixture builds `Achievement` / `MyAchievement` (`entities/achievement/lib/achievement.test.ts`), add `quest: false, soon: false` / `taken: false`.

- [ ] **Step 6: Commit**

```bash
git add api/src/lib/achievements/catalog.ts api/src/lib/achievements/catalog.test.ts api/src/lib/achievements/progress.ts api/src/lib/achievements/progress.test.ts api/src/lib/achievements/dto.ts api/src/contracts/achievements.ts api/src/routes/me-achievements.ts api/src/routes/me-achievements.test.ts api/src/routes/achievements.test.ts web/src/types/contracts.d.ts web/src/entities/achievement/lib/achievement.test.ts
git commit -m "api: каталог — 6 заданий «Взять», «Микс-игрок» скоро, раздел «Сайт и серии»"
```

---

### Task 3: Learn refs for the API (games and glossary terms)

**Files:**
- Create: `web/src/content/learn/quest-refs.test.ts`
- Create (generated): `api/src/lib/quests/learn-refs.ts`

- [ ] **Step 1: The test.** Create `web/src/content/learn/quest-refs.test.ts`:

```ts
// web/src/content/learn/quest-refs.test.ts — the API checks «Все правила» / «Словарь» marks against
// api/src/lib/quests/learn-refs.ts; this keeps that file equal to the content (a new game or term fails here).
// Regenerate: cd web && UPDATE_LEARN_REFS=1 npx vitest run src/content/learn/quest-refs.test.ts
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "./glossary";
import { GAME_SLUGS } from "./registry";

const FILE = path.resolve(process.cwd(), "../api/src/lib/quests/learn-refs.ts");
const list = (xs: readonly string[]) => xs.map((x) => `  ${JSON.stringify(x)},`).join("\n");
const render = () => `// api/src/lib/quests/learn-refs.ts — GENERATED from web/src/content/learn (games, glossary terms); do not edit by hand.
// Regenerate: cd web && UPDATE_LEARN_REFS=1 npx vitest run src/content/learn/quest-refs.test.ts
export const GAME_SLUGS: readonly string[] = [
${list(GAME_SLUGS)}
];

export const TERM_SLUGS: readonly string[] = [
${list(GLOSSARY.map((t) => t.slug))}
];
`;

describe("api learn refs", () => {
  it("api/src/lib/quests/learn-refs.ts lists every game and glossary term", () => {
    const want = render();
    if (process.env.UPDATE_LEARN_REFS) {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFileSync(FILE, want);
    }
    expect(fs.existsSync(FILE) ? fs.readFileSync(FILE, "utf8") : "").toBe(want);
  });
});
```

- [ ] **Step 2: Run it.** `cd $WT/web && npx vitest run src/content/learn/quest-refs.test.ts` → FAIL (file missing).

- [ ] **Step 3: Generate.** Run `UPDATE_LEARN_REFS=1 npx vitest run src/content/learn/quest-refs.test.ts` → PASS. Check `grep -c '^  "' ../api/src/lib/quests/learn-refs.ts`: it should be about 20 + 299. Check `cd ../api && npx tsc --noEmit` → PASS.

- [ ] **Step 4: Commit**

```bash
git add web/src/content/learn/quest-refs.test.ts api/src/lib/quests/learn-refs.ts
git commit -m "learn: список игр и терминов для проверки отметок заданий в API"
```

---

### Task 4: Pure quest rules

**Files:**
- Create: `api/src/lib/quests/rules.ts`, `api/src/lib/quests/rules.test.ts`

- [ ] **Step 1: Write the failing test.** `rules.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { QUEST_KEYS, achievementByKey } from "../achievements/catalog";
import { GAME_SLUGS } from "./learn-refs";
import { DAILY_CAP, dedupeRef, fanStreak, isNight, isQuestKey, mskDayNumber, prevDay, questTarget, type RefContext } from "./rules";

const ctx: RefContext = {
  posts: new Set(["p1"]),
  streams: new Map<string, number | null>([["s1", 1765000000000], ["s2", null]]),
  festivals: new Set(["f1"]),
  games: new Set(["omaha"]),
  terms: new Set(["nuts"]),
};
const day = new Date("2026-12-13T10:00:00Z"); // 13:00 MSK
const night = new Date("2026-12-12T23:30:00Z"); // 02:30 MSK, Dec 13

describe("dedupeRef", () => {
  it("reader, rules, terms: the ref itself when it exists", () => {
    expect(dedupeRef("reader", "p1", ctx, day)).toEqual({ dedupe: "p1" });
    expect(dedupeRef("reader", "p9", ctx, day)).toEqual({ status: "invalid" });
    expect(dedupeRef("all-rules", "omaha", ctx, day)).toEqual({ dedupe: "omaha" });
    expect(dedupeRef("glossary", "kicker", ctx, day)).toEqual({ status: "invalid" });
  });
  it("viewer: one count per broadcast (channel + start); no start → per MSK date", () => {
    expect(dedupeRef("viewer", "s1", ctx, day)).toEqual({ dedupe: "s1@1765000000000" });
    expect(dedupeRef("viewer", "s2", ctx, day)).toEqual({ dedupe: "s2@2026-12-13" });
    expect(dedupeRef("viewer", "s3", ctx, day)).toEqual({ status: "not_live" });
  });
  it("fan-live: festival + MSK date", () => {
    expect(dedupeRef("fan-live", "f1", ctx, day)).toEqual({ dedupe: "f1:2026-12-13" });
    expect(dedupeRef("fan-live", "f1", ctx, new Date("2026-12-12T21:30:00Z"))).toEqual({ dedupe: "f1:2026-12-13" }); // 00:30 MSK
    expect(dedupeRef("fan-live", "f2", ctx, day)).toEqual({ status: "not_live" });
  });
  it("night: 02:00–06:00 MSK on a live stream or festival; one per MSK date", () => {
    expect(dedupeRef("night-session", "s:s1", ctx, night)).toEqual({ dedupe: "2026-12-13" });
    expect(dedupeRef("night-session", "f:f1", ctx, night)).toEqual({ dedupe: "2026-12-13" });
    expect(dedupeRef("night-session", "s:s1", ctx, day)).toEqual({ status: "not_night" });
    expect(dedupeRef("night-session", "f:f9", ctx, night)).toEqual({ status: "not_live" });
    expect(dedupeRef("night-session", "x:s1", ctx, night)).toEqual({ status: "invalid" });
    expect(dedupeRef("night-session", "s:s1", ctx, new Date("2026-12-13T03:00:00Z"))).toEqual({ status: "not_night" }); // 06:00
  });
});

describe("helpers", () => {
  it("night hours and MSK days", () => {
    expect([new Date("2026-12-12T22:59:00Z"), new Date("2026-12-12T23:00:00Z"), new Date("2026-12-13T02:59:00Z")].map(isNight))
      .toEqual([false, true, true]);
    expect(mskDayNumber(new Date("2026-12-31T21:30:00Z"))).toBe(20270101);
    expect(prevDay("2026-03-01", 1)).toBe("2026-02-28");
    expect(prevDay("2026-01-01", 2)).toBe("2025-12-30");
  });
  it("streak: today + yesterday + the day before", () => {
    expect([fanStreak(false, true), fanStreak(true, false), fanStreak(true, true)]).toEqual([1, 2, 3]);
  });
  it("target: the next tier, or the last once all are reached", () => {
    const reader = achievementByKey("reader")!;
    expect([0, 1, 2, 3].map((tier) => questTarget(reader, tier))).toEqual([20, 100, 500, 500]);
  });
  it("a cap for every quest; «Все правила» ends at every game", () => {
    expect(Object.keys(DAILY_CAP).sort()).toEqual([...QUEST_KEYS].sort());
    expect(QUEST_KEYS.every(isQuestKey)).toBe(true);
    expect(isQuestKey("mix-player")).toBe(false);
    expect(achievementByKey("all-rules")!.tiers.at(-1)!.threshold).toBe(GAME_SLUGS.length);
  });
});
```

- [ ] **Step 2: Run it.** `cd $WT/api && npx vitest run src/lib/quests/rules.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement.** `rules.ts`:

```ts
// api/src/lib/quests/rules.ts — the rules of the opt-in quests (pure): which counted ref a mark stands for, the daily
// caps, the night hours, the «Болельщик» streak. Times are the server's, Moscow = UTC+3 (as lib/achievements/evaluate.ts).
import type { Achievement } from "../achievements/catalog";
import { mskDate, mskHour } from "../achievements/evaluate";

export type QuestKey = "reader" | "viewer" | "fan-live" | "night-session" | "all-rules" | "glossary";

/** Marks counted per user per quest per MSK date: well above real reading/watching, well below scripted farming. */
export const DAILY_CAP: Record<QuestKey, number> = {
  reader: 30, viewer: 6, "fan-live": 3, "night-session": 1, "all-rules": 10, glossary: 40,
};
export const isQuestKey = (k: string): k is QuestKey => Object.hasOwn(DAILY_CAP, k);

export const NIGHT_FROM = 2;
export const NIGHT_TO = 6;
/** «Ночная сессия»: 02:00–05:59 Moscow time, by the server clock. */
export const isNight = (now: Date): boolean => {
  const h = mskHour(now);
  return h >= NIGHT_FROM && h < NIGHT_TO;
};
/** MSK date as yyyymmdd (UserAchievement.markDay). */
export const mskDayNumber = (now: Date): number => Number(mskDate(now).replaceAll("-", ""));
/** YYYY-MM-DD `n` days before `day`. */
export const prevDay = (day: string, n: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/** What a mark may point at right now (lib/quests/refs.ts builds it). streams: id → startedAt ms (null if unknown). */
export type RefContext = {
  posts: ReadonlySet<string>;
  streams: ReadonlyMap<string, number | null>;
  festivals: ReadonlySet<string>;
  games: ReadonlySet<string>;
  terms: ReadonlySet<string>;
};
export type RefCheck = { dedupe: string } | { status: "invalid" | "not_live" | "not_night" };

/** The UserQuestRef.ref a mark counts as (the server-side dedupe), or why it doesn't count. */
export function dedupeRef(key: QuestKey, ref: string, ctx: RefContext, now: Date): RefCheck {
  switch (key) {
    case "reader": return ctx.posts.has(ref) ? { dedupe: ref } : { status: "invalid" };
    case "all-rules": return ctx.games.has(ref) ? { dedupe: ref } : { status: "invalid" };
    case "glossary": return ctx.terms.has(ref) ? { dedupe: ref } : { status: "invalid" };
    case "viewer": {
      if (!ctx.streams.has(ref)) return { status: "not_live" };
      const at = ctx.streams.get(ref);
      return { dedupe: `${ref}@${at ?? mskDate(now)}` }; // one broadcast once
    }
    case "fan-live": return ctx.festivals.has(ref) ? { dedupe: `${ref}:${mskDate(now)}` } : { status: "not_live" };
    case "night-session": {
      const [kind, id] = [ref.slice(0, 2), ref.slice(2)];
      if (kind !== "s:" && kind !== "f:") return { status: "invalid" };
      if (!isNight(now)) return { status: "not_night" };
      const live = kind === "s:" ? ctx.streams.has(id) : ctx.festivals.has(id);
      return live ? { dedupe: mskDate(now) } : { status: "not_live" };
    }
  }
}

/** «Болельщик»: consecutive MSK dates of one festival ending today. */
export const fanStreak = (yesterday: boolean, dayBefore: boolean): number => (yesterday ? (dayBefore ? 3 : 2) : 1);

/** «N / M» target: the next tier's threshold, or the last one once every tier is reached. */
export const questTarget = (a: Pick<Achievement, "tiers">, tier: number): number =>
  (a.tiers[tier] ?? a.tiers[a.tiers.length - 1]).threshold;
```

- [ ] **Step 4: Run.** `npx vitest run src/lib/quests/rules.test.ts && npx tsc --noEmit` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/quests/rules.ts api/src/lib/quests/rules.test.ts
git commit -m "api: правила заданий — ссылки для дедупа, лимиты в день, ночь и серия «Болельщика»"
```

---

### Task 5: Ref context — live snapshot and post cache

**Files:**
- Create: `api/src/lib/quests/refs.ts`, `api/src/lib/quests/refs.test.ts`

- [ ] **Step 1: Write the failing test.** `refs.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { fakePrisma } from "../../../test/fakePrisma";
import { refContext, resetRefCaches } from "./refs";

const now = new Date("2026-12-13T10:00:00Z");
let calls: string[] = [];
beforeEach(() => {
  resetRefCaches();
  calls = [];
  h.db = fakePrisma({
    "stream.findMany": () => { calls.push("streams"); return [{ id: "s1", startedAt: new Date(1765000000000) }, { id: "s2", startedAt: null }]; },
    "festival.findMany": () => {
      calls.push("festivals");
      return [
        { id: "f1", startDate: new Date("2026-12-10T00:00:00Z"), endDate: new Date("2026-12-20T00:00:00Z"), status: "UPCOMING", timezone: "Europe/Moscow" },
        { id: "f2", startDate: new Date("2026-11-01T00:00:00Z"), endDate: new Date("2026-11-05T00:00:00Z"), status: "ONGOING", timezone: null },
      ];
    },
    "post.findMany": (a: { where: { id: { in: string[] } } }) => { calls.push(`posts:${a.where.id.in.join(",")}`); return a.where.id.in.filter((id) => id !== "p9").map((id) => ({ id })); },
  });
});

describe("refContext", () => {
  it("live streams with their start; only ONGOING live-coverage festivals (phase from the dates)", async () => {
    const c = await refContext([{ key: "viewer", ref: "s1" }], now);
    expect([...c.streams]).toEqual([["s1", 1765000000000], ["s2", null]]);
    expect([...c.festivals]).toEqual(["f1"]);
    expect(c.games.has("texas-holdem")).toBe(true);
  });
  it("the live snapshot is read once a minute for the whole process", async () => {
    await refContext([{ key: "fan-live", ref: "f1" }], now);
    await refContext([{ key: "night-session", ref: "s:s1" }], new Date(now.getTime() + 59_000));
    expect(calls.filter((c) => c === "streams")).toHaveLength(1);
    await refContext([{ key: "viewer", ref: "s1" }], new Date(now.getTime() + 61_000));
    expect(calls.filter((c) => c === "streams")).toHaveLength(2);
  });
  it("no live read for learn and reader marks", async () => {
    await refContext([{ key: "glossary", ref: "nuts" }], now);
    expect(calls).toEqual([]);
  });
  it("published posts by a batched read, then from the cache", async () => {
    const a = await refContext([{ key: "reader", ref: "p1" }, { key: "reader", ref: "p9" }], now);
    expect([...a.posts]).toEqual(["p1"]);
    await refContext([{ key: "reader", ref: "p1" }, { key: "reader", ref: "p2" }], now);
    expect(calls).toEqual(["posts:p1,p9", "posts:p2"]);
  });
});
```

- [ ] **Step 2: Run it.** `npx vitest run src/lib/quests/refs.test.ts` → FAIL.

- [ ] **Step 3: Implement.** `refs.ts`:

```ts
// api/src/lib/quests/refs.ts — what quest marks may point at, checked cheaply:
// - live streams and live-coverage festivals: one in-memory snapshot per process, refreshed at most once a minute
//   (2 queries a minute in all, however many marks come in; the api runs one replica — ops/DEPLOY.md);
// - published posts: a batched primary-key read behind a 10-minute positive cache;
// - games and glossary terms: the static lists in learn-refs.ts (generated from the web content).
import { prisma } from "../prisma";
import { phase } from "../phase";
import { GAME_SLUGS, TERM_SLUGS } from "./learn-refs";
import type { RefContext } from "./rules";

const LIVE_TTL_MS = 60_000;
const POST_TTL_MS = 10 * 60_000;
const POST_CACHE_MAX = 20_000;
const GAMES: ReadonlySet<string> = new Set(GAME_SLUGS);
const TERMS: ReadonlySet<string> = new Set(TERM_SLUGS);
const LIVE_KEYS = new Set(["viewer", "fan-live", "night-session"]);

type Live = { at: number; streams: Map<string, number | null>; festivals: Set<string> };
let live: Live | null = null;
let loading: Promise<Live> | null = null;
const posts = new Map<string, number>(); // id → cached until (ms)

async function loadLive(now: Date): Promise<Live> {
  const [streams, festivals] = await Promise.all([
    prisma.stream.findMany({ where: { isLive: true, active: true }, select: { id: true, startedAt: true } }),
    prisma.festival.findMany({
      where: { liveCoverage: true },
      select: { id: true, startDate: true, endDate: true, status: true, timezone: true },
    }),
  ]);
  return {
    at: now.getTime(),
    streams: new Map(streams.map((s) => [s.id, s.startedAt?.getTime() ?? null])),
    festivals: new Set(festivals.filter((f) => phase(f, f.timezone, now) === "ONGOING").map((f) => f.id)),
  };
}

async function liveRefs(now: Date): Promise<Live> {
  if (live && now.getTime() - live.at < LIVE_TTL_MS) return live;
  loading ??= loadLive(now)
    .then((l) => (live = l))
    .finally(() => { loading = null; });
  return loading;
}

async function publishedPosts(ids: string[], now: Date): Promise<Set<string>> {
  const t = now.getTime();
  const ok = new Set(ids.filter((id) => (posts.get(id) ?? 0) > t));
  const ask = [...new Set(ids.filter((id) => !ok.has(id)))];
  if (ask.length) {
    const found = await prisma.post.findMany({ where: { id: { in: ask }, published: true }, select: { id: true } });
    if (posts.size + found.length > POST_CACHE_MAX) posts.clear();
    for (const p of found) {
      posts.set(p.id, t + POST_TTL_MS);
      ok.add(p.id);
    }
  }
  return ok;
}

/** Everything dedupeRef() needs for one batch of marks. */
export async function refContext(items: { key: string; ref: string }[], now: Date): Promise<RefContext> {
  const l = items.some((i) => LIVE_KEYS.has(i.key)) ? await liveRefs(now) : { streams: new Map<string, number | null>(), festivals: new Set<string>() };
  const postIds = items.filter((i) => i.key === "reader").map((i) => i.ref);
  return {
    posts: postIds.length ? await publishedPosts(postIds, now) : new Set(),
    streams: l.streams,
    festivals: l.festivals,
    games: GAMES,
    terms: TERMS,
  };
}

/** Tests only. */
export const resetRefCaches = () => {
  live = null;
  loading = null;
  posts.clear();
};
```

`phase()` takes `Dated` (`status: Phase`); the Prisma `EventStatus` string union is the same three values. If `tsc` complains, pass `{ startDate: f.startDate, endDate: f.endDate, status: f.status as Phase }` (import `type Phase`).

- [ ] **Step 4: Run.** `npx vitest run src/lib/quests && npx tsc --noEmit` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/quests/refs.ts api/src/lib/quests/refs.test.ts
git commit -m "api: проверка ссылок отметок — снимок эфиров раз в минуту, кэш постов"
```

---

### Task 6: Take / drop service

**Files:**
- Create: `api/src/lib/quests/take.ts`, `api/src/lib/quests/take.test.ts`

- [ ] **Step 1: Write the failing test.** `take.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { setQuestTaken } from "./take";

const now = new Date("2026-12-13T10:00:00Z");
const row = (x: Record<string, unknown> = {}) => ({ key: "reader", progress: 12, current: 0, tier: 0, tierAt: null, takenAt: null, ...x });

function db(spec: FakeSpec, flags = { achievementsAt: new Date(), bannedAt: null as Date | null }) {
  const saved: { create: Record<string, unknown>; update: Record<string, unknown> }[] = [];
  h.db = fakePrisma({
    $queryRaw: () => [flags],
    "userAchievement.upsert": (a: (typeof saved)[number]) => { saved.push(a); return row({ ...a.update }); },
    ...spec,
  });
  return saved;
}

describe("setQuestTaken", () => {
  it("only quests: a 5a achievement or «скоро» is unknown", async () => {
    db({});
    expect(await setQuestTaken("u1", "bullseye", true, now)).toEqual({ error: "unknown_quest" });
    expect(await setQuestTaken("u1", "mix-player", true, now)).toEqual({ error: "unknown_quest" });
  });
  it("take: takenAt = now; progress kept", async () => {
    const saved = db({ "userAchievement.findUnique": row() });
    const r = await setQuestTaken("u1", "reader", true, now);
    expect(saved[0].update).toEqual({ takenAt: now });
    expect(r).toMatchObject({ row: { key: "reader", progress: 12, takenAt: now } });
  });
  it("taking again keeps the first takenAt", async () => {
    const first = new Date("2026-12-01T00:00:00Z");
    const saved = db({ "userAchievement.findUnique": row({ takenAt: first }) });
    await setQuestTaken("u1", "reader", true, now);
    expect(saved[0].update).toEqual({ takenAt: first });
  });
  it("a finished quest can't be taken", async () => {
    db({ "userAchievement.findUnique": row({ tier: 3, progress: 500 }) });
    expect(await setQuestTaken("u1", "reader", true, now)).toEqual({ error: "finished" });
  });
  it("drop: takenAt = null; never taken → nothing written", async () => {
    const saved = db({ "userAchievement.findUnique": row({ takenAt: now }) });
    await setQuestTaken("u1", "reader", false, now);
    expect(saved[0].update).toEqual({ takenAt: null });
    const none = db({ "userAchievement.findUnique": null });
    expect(await setQuestTaken("u1", "viewer", false, now)).toMatchObject({ row: { key: "viewer", progress: 0, takenAt: null } });
    expect(none).toEqual([]);
  });
  it("banned (or not counted yet) → banned", async () => {
    db({ "userAchievement.findUnique": row() }, { achievementsAt: new Date(), bannedAt: new Date() });
    expect(await setQuestTaken("u1", "reader", true, now)).toEqual({ error: "banned" });
  });
});
```

- [ ] **Step 2: Run it.** `npx vitest run src/lib/quests/take.test.ts` → FAIL.

- [ ] **Step 3: Implement.** `take.ts`:

```ts
// api/src/lib/quests/take.ts — «Взять» / «Отказаться». Only `takenAt` changes: progress and tiers stay, so a quest taken
// again continues. A finished quest (last tier) can't be taken. The caller runs ensureAchievements() first.
import { prisma } from "../prisma";
import { achievementByKey, maxTier } from "../achievements/catalog";
import { lockForAchievements } from "../achievements/progress";

const SELECT = { key: true, progress: true, current: true, tier: true, tierAt: true, takenAt: true } as const;
export type QuestRowOut = { key: string; progress: number; current: number; tier: number; tierAt: Date | null; takenAt: Date | null };
export type ToggleResult = { row: QuestRowOut } | { error: "unknown_quest" | "finished" | "banned" };

export async function setQuestTaken(userId: string, key: string, taken: boolean, now = new Date()): Promise<ToggleResult> {
  const a = achievementByKey(key);
  if (!a?.quest) return { error: "unknown_quest" };
  return prisma.$transaction(async (tx): Promise<ToggleResult> => {
    if (!(await lockForAchievements(tx, userId))) return { error: "banned" };
    const row = await tx.userAchievement.findUnique({ where: { userId_key: { userId, key } }, select: SELECT });
    if (!taken && !row) return { row: { key, progress: 0, current: 0, tier: 0, tierAt: null, takenAt: null } };
    if (taken && row && row.tier >= maxTier(a)) return { error: "finished" };
    const takenAt = taken ? (row?.takenAt ?? now) : null;
    const saved = await tx.userAchievement.upsert({
      where: { userId_key: { userId, key } },
      create: { userId, key, takenAt },
      update: { takenAt },
      select: SELECT,
    });
    return { row: saved };
  });
}
```

- [ ] **Step 4: Run.** `npx vitest run src/lib/quests && npx tsc --noEmit` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/quests/take.ts api/src/lib/quests/take.test.ts
git commit -m "api: взять / отказаться от задания — прогресс сохраняется"
```

---

### Task 7: Marks service

**Files:**
- Create: `api/src/lib/quests/marks.ts`, `api/src/lib/quests/marks.test.ts`

- [ ] **Step 1: Write the failing test.** `marks.test.ts` tests the transaction part with a fake `tx` and a hand-built context:

```ts
import { describe, it, expect } from "vitest";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { applyMarksTx } from "./marks";
import type { RefContext } from "./rules";

const now = new Date("2026-12-13T10:00:00Z"); // MSK 2026-12-13
const ctx: RefContext = { posts: new Set(["p1", "p2"]), streams: new Map(), festivals: new Set(["f1"]), games: new Set(), terms: new Set() };
const taken = new Date("2026-12-10T00:00:00Z");
const row = (key: string, x: Record<string, unknown> = {}) =>
  ({ key, progress: 0, current: 0, tier: 0, takenAt: taken, markDay: 0, markCount: 0, ...x });

function db(rows: unknown[], inserted: { key: string; ref: string }[], spec: FakeSpec = {}, flags = { achievementsAt: new Date(), bannedAt: null }) {
  const days: Record<string, unknown>[] = [];
  const upserts: Record<string, unknown>[] = [];
  const deletes: unknown[][] = [];
  const ledger: string[] = [];
  const tx = fakePrisma({
    $queryRaw: (sql: string) => {
      if (sql.includes("FOR UPDATE")) return [flags];
      if (sql.includes('INSERT INTO "UserQuestRef"')) return inserted;
      throw new Error("unexpected query " + sql);
    },
    "userAchievement.findMany": rows,
    "userAchievement.upsert": (a: { update: Record<string, unknown> }) => { upserts.push(a.update); return {}; },
    "userAchievement.update": (a: { data: Record<string, unknown> }) => { days.push(a.data); return { key: "x" }; },
    "userQuestRef.findMany": [],
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      if (a.sql.includes('DELETE FROM "UserQuestRef"')) deletes.push(a.values);
      const k = a.values.find((v) => typeof v === "string" && v.startsWith("ach:"));
      if (a.sql.includes('INSERT INTO "PointsEntry"') && typeof k === "string") ledger.push(k);
      return 1;
    },
    ...spec,
  });
  return { tx, days, upserts, deletes, ledger };
}

describe("applyMarksTx", () => {
  it("counts a fresh ref of a taken quest; rejects the rest with a reason", async () => {
    const d = db([row("reader", { progress: 19 })], [{ key: "reader", ref: "p1" }]);
    const out = await applyMarksTx(d.tx, "u1", [
      { key: "reader", ref: "p1" }, { key: "reader", ref: "p1" }, { key: "reader", ref: "p9" },
      { key: "viewer", ref: "s1" }, { key: "goat", ref: "x" },
    ], ctx, now);
    expect(out.map((o) => o.status)).toEqual(["counted", "duplicate", "invalid", "not_taken", "invalid"]);
    expect(out[0]).toMatchObject({ progress: 20, tier: 1, target: 100, points: 10 });
    expect(d.ledger).toEqual(["ach:u1:reader:1"]);
    expect(d.days).toEqual([{ markDay: 20261213, markCount: 1 }]);
  });
  it("a ref counted before is a duplicate (the insert returned nothing)", async () => {
    const d = db([row("reader")], []);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p2" }], ctx, now);
    expect(out[0].status).toBe("duplicate");
    expect(d.upserts).toEqual([]);
  });
  it("the daily cap counts today's marks only", async () => {
    const full = db([row("reader", { markDay: 20261213, markCount: 30 })], []);
    expect((await applyMarksTx(full.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now))[0].status).toBe("capped");
    const yesterday = db([row("reader", { markDay: 20261212, markCount: 30 })], [{ key: "reader", ref: "p1" }]);
    expect((await applyMarksTx(yesterday.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now))[0].status).toBe("counted");
    expect(yesterday.days).toEqual([{ markDay: 20261213, markCount: 1 }]);
  });
  it("the last tier finishes the quest: not taken any more, its refs deleted", async () => {
    const d = db([row("reader", { progress: 499, tier: 2 })], [{ key: "reader", ref: "p1" }]);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now);
    expect(out[0]).toMatchObject({ status: "counted", progress: 500, tier: 3, target: 500, points: 40 });
    expect(d.days).toEqual([{ markDay: 20261213, markCount: 1, takenAt: null }]);
    expect(d.deletes).toEqual([["u1", "reader"]]);
  });
  it("a dropped or finished quest counts nothing", async () => {
    const d = db([row("reader", { takenAt: null }), row("viewer", { tier: 2, progress: 25 })], []);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }, { key: "viewer", ref: "s1" }], ctx, now);
    expect(out.map((o) => o.status)).toEqual(["not_taken", "finished"]);
  });
  it("«Болельщик»: the third MSK date in a row of one festival", async () => {
    const d = db([row("fan-live")], [{ key: "fan-live", ref: "f1:2026-12-13" }], {
      "userQuestRef.findMany": [{ ref: "f1:2026-12-12" }, { ref: "f1:2026-12-11" }],
    });
    const out = await applyMarksTx(d.tx, "u1", [{ key: "fan-live", ref: "f1" }], ctx, now);
    expect(out[0]).toMatchObject({ status: "counted", progress: 1, tier: 1, points: 20 });
    const two = db([row("fan-live")], [{ key: "fan-live", ref: "f1:2026-12-13" }], { "userQuestRef.findMany": [{ ref: "f1:2026-12-12" }] });
    const o2 = await applyMarksTx(two.tx, "u1", [{ key: "fan-live", ref: "f1" }], ctx, now);
    expect(o2[0]).toMatchObject({ status: "counted", progress: 0, tier: 0 });
    expect(two.upserts[0]).toMatchObject({ current: 2 });
  });
  it("banned or not counted yet → nothing", async () => {
    const d = db([], [], {}, { achievementsAt: new Date(), bannedAt: new Date() as unknown as null });
    expect((await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now))[0].status).toBe("not_taken");
  });
});
```

- [ ] **Step 2: Run it.** `npx vitest run src/lib/quests/marks.test.ts` → FAIL.

- [ ] **Step 3: Implement.** `marks.ts`:

```ts
// api/src/lib/quests/marks.ts — POST /me/quests/marks: activity marks of taken quests → progress, tiers and points
// (through lib/achievements/progress.ts applyUpdates: ledger reason ACHIEVEMENT). Every answer is final for the client.
// One short transaction per batch: lock the user row, read the quest rows, insert the new refs (the dedupe), update.
import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../prisma";
import type { Tx } from "../points/ledger";
import { achievementByKey, maxTier } from "../achievements/catalog";
import { applyUpdates, lockForAchievements } from "../achievements/progress";
import { nextRow, type Row, type Update } from "../achievements/rows";
import { refContext } from "./refs";
import { DAILY_CAP, dedupeRef, fanStreak, isQuestKey, mskDayNumber, prevDay, questTarget, type QuestKey, type RefContext } from "./rules";

export type MarkStatus = "counted" | "duplicate" | "capped" | "not_taken" | "finished" | "invalid" | "not_live" | "not_night";
export type MarkIn = { key: string; ref: string };
export type MarkOut = { key: string; ref: string; status: MarkStatus; progress: number; target: number; tier: number; points: number };

type QuestRow = Row & { key: string; takenAt: Date | null; markDay: number; markCount: number };

export async function applyMarks(userId: string, items: MarkIn[], now = new Date()): Promise<MarkOut[]> {
  const ctx = await refContext(items, now); // outside the transaction: memory, or one primary-key read
  return prisma.$transaction((tx) => applyMarksTx(tx, userId, items, ctx, now));
}

export async function applyMarksTx(tx: Tx, userId: string, items: MarkIn[], ctx: RefContext, now: Date): Promise<MarkOut[]> {
  const out: MarkOut[] = items.map((i) => ({ key: i.key, ref: i.ref, status: "invalid", progress: 0, target: 0, tier: 0, points: 0 }));
  if (!(await lockForAchievements(tx, userId))) {
    for (const o of out) o.status = "not_taken";
    return out;
  }
  const keys = [...new Set(items.map((i) => i.key).filter(isQuestKey))];
  const found: QuestRow[] = keys.length
    ? await tx.userAchievement.findMany({
        where: { userId, key: { in: keys } },
        select: { key: true, progress: true, current: true, tier: true, takenAt: true, markDay: true, markCount: true },
      })
    : [];
  const rows = new Map(found.map((r) => [r.key, r]));
  const day = mskDayNumber(now);
  const usedToday = (r: QuestRow) => (r.markDay === day ? r.markCount : 0);
  const used = new Map(found.map((r) => [r.key, usedToday(r)]));

  const fresh: { i: number; key: QuestKey; dedupe: string }[] = [];
  const seen = new Set<string>();
  items.forEach((it, i) => {
    if (!isQuestKey(it.key)) return; // invalid
    const a = achievementByKey(it.key)!;
    const row = rows.get(it.key);
    if (row) Object.assign(out[i], { progress: row.progress, tier: row.tier, target: questTarget(a, row.tier) });
    if (!row || !row.takenAt) { out[i].status = "not_taken"; return; }
    if (row.tier >= maxTier(a)) { out[i].status = "finished"; return; }
    const check = dedupeRef(it.key, it.ref, ctx, now);
    if ("status" in check) { out[i].status = check.status; return; }
    const id = `${it.key}|${check.dedupe}`;
    if (seen.has(id)) { out[i].status = "duplicate"; return; }
    if (used.get(it.key)! >= DAILY_CAP[it.key]) { out[i].status = "capped"; return; }
    seen.add(id);
    used.set(it.key, used.get(it.key)! + 1);
    fresh.push({ i, key: it.key, dedupe: check.dedupe });
  });
  if (fresh.length === 0) return out;

  const inserted = await tx.$queryRaw<{ key: string; ref: string }[]>`
    INSERT INTO "UserQuestRef" ("userId", "key", "ref", "createdAt")
    VALUES ${Prisma.join(fresh.map((f) => Prisma.sql`(${userId}, ${f.key}, ${f.dedupe}, ${now})`))}
    ON CONFLICT DO NOTHING
    RETURNING "key", "ref"`;
  const got = new Set(inserted.map((r) => `${r.key}|${r.ref}`));
  for (const f of fresh) out[f.i].status = got.has(`${f.key}|${f.dedupe}`) ? "counted" : "duplicate";

  for (const key of keys) {
    const counted = fresh.filter((f) => f.key === key && out[f.i].status === "counted");
    if (counted.length === 0) continue;
    const a = achievementByKey(key)!;
    const row = rows.get(key)!;
    const before: Row = { progress: row.progress, current: row.current, tier: row.tier };
    const update = await questUpdate(tx, userId, key, counted.map((f) => f.dedupe), before);
    const reached = await applyUpdates(tx, userId, [update], now, new Map([[key, before]]));
    const after = nextRow(a, before, update).row;
    const finished = after.tier >= maxTier(a);
    await tx.userAchievement.update({
      where: { userId_key: { userId, key } },
      data: { markDay: day, markCount: usedToday(row) + counted.length, ...(finished ? { takenAt: null } : {}) },
      select: { key: true },
    });
    if (finished) await tx.$executeRaw`DELETE FROM "UserQuestRef" WHERE "userId" = ${userId} AND "key" = ${key}`;
    const points = reached.reduce((s, r) => s + a.tiers[r.tier - 1].points, 0);
    for (const f of counted) Object.assign(out[f.i], { progress: after.progress, tier: after.tier, target: questTarget(a, after.tier) });
    out[counted[counted.length - 1].i].points = points;
  }
  return out;
}

/** The progress update for the refs just counted. «Болельщик»: a 3-day streak of one festival (previous days by PK). */
async function questUpdate(tx: Tx, userId: string, key: QuestKey, dedupes: string[], before: Row): Promise<Update> {
  if (key === "night-session") return { key, set: 1 };
  if (key !== "fan-live") return { key, add: dedupes.length };
  let best = 0;
  for (const d of dedupes) {
    const cut = d.lastIndexOf(":");
    const [fest, date] = [d.slice(0, cut), d.slice(cut + 1)];
    const [y1, y2] = [`${fest}:${prevDay(date, 1)}`, `${fest}:${prevDay(date, 2)}`];
    const prev = await tx.userQuestRef.findMany({ where: { userId, key, ref: { in: [y1, y2] } }, select: { ref: true } });
    const has = new Set(prev.map((p) => p.ref));
    best = Math.max(best, fanStreak(has.has(y1), has.has(y2)));
  }
  return { key, set: best >= 3 ? 1 : 0, current: best || before.current };
}
```

- [ ] **Step 4: Run.** `npx vitest run src/lib/quests src/lib/achievements && npx tsc --noEmit` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/quests/marks.ts api/src/lib/quests/marks.test.ts
git commit -m "api: отметки заданий — дедуп, лимит в день, уровни и очки, завершение на золоте"
```

---

### Task 8: Routes and contracts

**Files:**
- Create: `api/src/contracts/quests.ts`, `api/src/routes/me-quests.ts`, `api/src/routes/me-quests.test.ts`
- Modify: `api/src/contracts/index.ts`, `api/src/routes/me.ts`, `web/src/types/contracts.d.ts` (generated), `api/test/contractFixtures.ts` (if it breaks)

- [ ] **Step 1: Contracts.** `api/src/contracts/quests.ts`:

```ts
// api/src/contracts/quests.ts — opt-in quests (routes/me-quests.ts): my taken quests, take/drop, activity marks.
import { z } from "zod";
import { myAchievementSchema } from "./achievements";

export const questKeySchema = z.enum(["reader", "viewer", "fan-live", "night-session", "all-rules", "glossary"]);

export const questMarkSchema = z.object({
  key: questKeySchema,
  ref: z.string().min(1).max(80).regex(/^[A-Za-z0-9:_-]+$/)
    .describe("post id | stream id | festival id | game slug | term slug; night-session: s:<streamId> | f:<festivalId>"),
});

export const questMarksBodySchema = z.object({ items: z.array(questMarkSchema).min(1).max(20) });

export const questMarkStatusSchema = z.enum(["counted", "duplicate", "capped", "not_taken", "finished", "invalid", "not_live", "not_night"]);

export const questMarkResultSchema = z.object({
  key: z.string(),
  ref: z.string(),
  status: questMarkStatusSchema.describe("Final: the client never resends an answered mark"),
  progress: z.int(),
  target: z.int().describe("The next tier's threshold (the last once all are reached)"),
  tier: z.int(),
  points: z.int().describe("Points credited by this batch for this quest (on its last counted mark)"),
});

export const questMarksResultSchema = z.object({ results: z.array(questMarkResultSchema) });

export const myQuestSchema = z.object({ key: questKeySchema, progress: z.int(), tier: z.int(), target: z.int() });
export const myQuestsSchema = z.object({ taken: z.array(myQuestSchema).describe("Taken quests: the site marks only these") });

export const questToggleSchema = z.object({ item: myAchievementSchema });
```

Register in `contracts/index.ts` (import the schemas; entries after `MyAchievements`): `QuestKey`, `QuestMark`, `QuestMarksBody`, `QuestMarkStatus`, `QuestMarkResult`, `QuestMarksResult`, `MyQuest`, `MyQuests`, `QuestToggle`.

- [ ] **Step 2: Write the failing route test.** `me-quests.test.ts`: copy the harness from `me-achievements.test.ts` (token, `app.use("/me", requireAuth, meQuestsRouter)`, `call()` that takes a method and body). Then:

```ts
const mk = vi.hoisted(() => ({ applyMarks: vi.fn() }));
vi.mock("../lib/quests/marks", () => mk);
const tk = vi.hoisted(() => ({ setQuestTaken: vi.fn() }));
vi.mock("../lib/quests/take", () => tk);
const bf = vi.hoisted(() => ({ ensureAchievements: vi.fn() }));
vi.mock("../lib/achievements/backfill", () => bf);

beforeEach(() => {
  marksLimiter.reset();
  toggleLimiter.reset();
  mk.applyMarks.mockReset();
  tk.setQuestTaken.mockReset();
  bf.ensureAchievements.mockReset();
  bf.ensureAchievements.mockResolvedValue(false);
});

describe("GET /me/quests", () => {
  it("my taken quests with the next target", async () => {
    const r = await call("GET", "/me/quests", undefined, { "userAchievement.findMany": [{ key: "reader", progress: 12, tier: 0 }] });
    expect(myQuestsSchema.parse(r.body)).toEqual({ taken: [{ key: "reader", progress: 12, tier: 0, target: 20 }] });
  });
});

describe("POST /me/quests/marks", () => {
  it("passes valid items to the service and returns its results", async () => {
    mk.applyMarks.mockResolvedValue([{ key: "reader", ref: "p1", status: "counted", progress: 12, target: 20, tier: 0, points: 0 }]);
    const r = await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p1" }] });
    expect(r.status).toBe(200);
    expect(mk.applyMarks).toHaveBeenCalledWith("u1", [{ key: "reader", ref: "p1" }]);
    expect(questMarksResultSchema.parse(r.body).results[0].status).toBe("counted");
  });
  it("400 on a bad body: unknown key, bad ref, more than 20 items", async () => {
    expect((await call("POST", "/me/quests/marks", { items: [{ key: "goat", ref: "x" }] })).status).toBe(400);
    expect((await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p 1" }] })).status).toBe(400);
    const many = Array.from({ length: 21 }, (_, i) => ({ key: "reader", ref: `p${i}` }));
    expect((await call("POST", "/me/quests/marks", { items: many })).status).toBe(400);
    expect(mk.applyMarks).not.toHaveBeenCalled();
  });
  it("403 for a banned user; 429 after 20 requests a minute", async () => {
    expect((await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p1" }] }, { "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } })).status).toBe(403);
    mk.applyMarks.mockResolvedValue([]);
    for (let i = 0; i < 20; i++) await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p1" }] });
    expect((await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p1" }] })).status).toBe(429);
  });
});

describe("POST /me/quests/:key/take | drop", () => {
  it("counts me first, then takes; returns my row", async () => {
    tk.setQuestTaken.mockResolvedValue({ row: { key: "reader", progress: 0, current: 0, tier: 0, tierAt: null, takenAt: new Date() } });
    const r = await call("POST", "/me/quests/reader/take");
    expect(bf.ensureAchievements).toHaveBeenCalledWith("u1");
    expect(tk.setQuestTaken).toHaveBeenCalledWith("u1", "reader", true);
    expect(questToggleSchema.parse(r.body).item).toMatchObject({ key: "reader", taken: true, medal: "locked" });
  });
  it("drop; 404 unknown quest; 409 finished", async () => {
    tk.setQuestTaken.mockResolvedValue({ row: { key: "reader", progress: 3, current: 0, tier: 0, tierAt: null, takenAt: null } });
    expect((await call("POST", "/me/quests/reader/drop")).body.item).toMatchObject({ taken: false, progress: 3 });
    expect(tk.setQuestTaken).toHaveBeenLastCalledWith("u1", "reader", false);
    tk.setQuestTaken.mockResolvedValue({ error: "unknown_quest" });
    expect((await call("POST", "/me/quests/bullseye/take")).status).toBe(404);
    tk.setQuestTaken.mockResolvedValue({ error: "finished" });
    expect((await call("POST", "/me/quests/reader/take")).status).toBe(409);
  });
});
```

Run `npx vitest run src/routes/me-quests.test.ts` → FAIL.

- [ ] **Step 3: Implement.** `api/src/routes/me-quests.ts`:

```ts
// api/src/routes/me-quests.ts — opt-in quests. Mounted inside routes/me.ts, behind its requireAuth.
// GET /me/quests (the site marks only these) · POST /me/quests/:key/take | drop · POST /me/quests/marks.
import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import type { AuthRequest } from "../middleware/auth";
import { createRateLimiter } from "../lib/feedback";
import { questMarksBodySchema } from "../contracts/quests";
import { ensureAchievements } from "../lib/achievements/backfill";
import { QUEST_KEYS, achievementByKey } from "../lib/achievements/catalog";
import { myRowDto } from "../lib/achievements/dto";
import { applyMarks } from "../lib/quests/marks";
import { questTarget } from "../lib/quests/rules";
import { setQuestTaken } from "../lib/quests/take";

const router = Router();

/** Mark batches per user: 20 a minute (the site flushes every 20 s at most, plus one right after a mark). */
export const marksLimiter = createRateLimiter({ limit: 20, windowMs: 60_000 });
/** «Взять» / «Отказаться» per user: 30 an hour. */
export const toggleLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 60_000 });

const limited = (limiter: typeof marksLimiter, userId: string, res: Response): boolean => {
  if (limiter.blocked(userId)) {
    sendError(res, 429, "rate_limited", "Too many requests — try again later");
    return true;
  }
  limiter.hit(userId);
  return false;
};

// GET /me/quests — {taken: [{key, progress, tier, target}]}
router.get("/quests", asyncHandler(async (req: AuthRequest, res) => {
  const rows = await prisma.userAchievement.findMany({
    where: { userId: req.userId!, key: { in: [...QUEST_KEYS] }, takenAt: { not: null } },
    select: { key: true, progress: true, tier: true },
  });
  res.json({
    taken: rows.flatMap((r) => {
      const a = achievementByKey(r.key);
      return a ? [{ key: r.key, progress: r.progress, tier: r.tier, target: questTarget(a, r.tier) }] : [];
    }),
  });
}));

// POST /me/quests/marks {items: [{key, ref}]} — 1..20 marks; every result status is final
router.post("/quests/marks", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) { sendError(res, 403, "banned", "Banned users don't earn points"); return; }
  if (limited(marksLimiter, req.userId!, res)) return;
  const body = questMarksBodySchema.safeParse(req.body);
  if (!body.success) { sendError(res, 400, "invalid_body", "items: 1–20 of {key, ref}"); return; }
  res.json({ results: await applyMarks(req.userId!, body.data.items) });
}));

const toggle = (taken: boolean) => asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  if (req.userBanned) { sendError(res, 403, "banned", "Banned users don't earn points"); return; }
  if (limited(toggleLimiter, userId, res)) return;
  await ensureAchievements(userId); // marks need a counted user (5a lock rule)
  const r = await setQuestTaken(userId, req.params.key as string, taken);
  if ("error" in r) {
    if (r.error === "unknown_quest") sendError(res, 404, "unknown_quest", "Not a quest");
    else if (r.error === "finished") sendError(res, 409, "finished", "Every tier is reached");
    else sendError(res, 403, "banned", "Banned users don't earn points");
    return;
  }
  res.json({ item: myRowDto(achievementByKey(r.row.key)!, r.row, new Date()) });
});

router.post("/quests/:key/take", toggle(true));
router.post("/quests/:key/drop", toggle(false));

export default router;
```

Mount it in `routes/me.ts`: `import meQuestsRouter from "./me-quests";` and `router.use(meQuestsRouter);` after `meAchievementsRouter`. Extend the comment line listing the sub-routers with «quests».

- [ ] **Step 4: Contracts out.** Run `npm run contracts`. Fix `test/contractFixtures.ts` / `src/contracts/contracts.test.ts` if a new schema needs a fixture (follow the existing entries for `MyAchievements`).

- [ ] **Step 5: Run.** `npx vitest run && npx tsc --noEmit` (whole API) → PASS.

- [ ] **Step 6: Commit**

```bash
git add api/src/contracts/quests.ts api/src/contracts/index.ts api/src/routes/me-quests.ts api/src/routes/me-quests.test.ts api/src/routes/me.ts web/src/types/contracts.d.ts
git commit -m "api: /me/quests — мои задания, взять / отказаться, приём отметок"
```

(Also add `api/test/contractFixtures.ts` / `api/src/contracts/contracts.test.ts` if they changed.)

---

### Task 9: Web — entity: quest state and my quests

**Files:**
- Modify: `web/src/types/api.ts`, `web/src/entities/achievement/{index.ts, api/queries.ts, api/use-achievements.ts, lib/achievement.ts, lib/achievement.test.ts}`

- [ ] **Step 1: Types.** `web/src/types/api.ts` re-exports `MyQuest, MyQuests, QuestKey, QuestMark, QuestMarkResult, QuestMarksResult, QuestMarkStatus, QuestToggle`, alphabetically with the others.

- [ ] **Step 2: Write the failing test.** In `lib/achievement.test.ts`, import `questState` and add:

```ts
describe("questState", () => {
  it("not a quest → null; soon; take; taken; done at the last tier", () => {
    expect(questState(a({}), undefined)).toBeNull();
    expect(questState(a({ soon: true }), undefined)).toBe("soon");
    const q = a({ key: "reader", quest: true });
    expect(questState(q, undefined)).toBe("take");
    expect(questState(q, mine({ key: "reader", progress: 30, tier: 1, taken: false }))).toBe("take");
    expect(questState(q, mine({ key: "reader", progress: 30, tier: 1, taken: true }))).toBe("taken");
    expect(questState(q, mine({ key: "reader", progress: 500, tier: 3, taken: false }))).toBe("done");
  });
});
```

Run `cd $WT/web && npx vitest run src/entities/achievement` → FAIL.

- [ ] **Step 3: Implement.** In `lib/achievement.ts`:

```ts
/** A card's quest side: «Взять», «N / M + Отказаться», finished (as any achievement), «скоро»; null = not a quest. */
export type QuestState = "take" | "taken" | "done" | "soon" | null;

export const questState = (a: Achievement, mine: MyAchievement | undefined): QuestState => {
  if (a.soon) return "soon";
  if (!a.quest) return null;
  if ((mine?.tier ?? 0) >= a.tiers.length) return "done";
  return mine?.taken ? "taken" : "take";
};
```

In `api/queries.ts`:

```ts
export const MY_QUESTS_KEY = ["me", "quests"] as const;

/** My taken quests: the trackers on post/stream/learn pages mark only these. Changes only on «Взять»/«Отказаться». */
export const myQuestsQuery = (token: string | undefined) =>
  queryOptions({
    queryKey: MY_QUESTS_KEY,
    queryFn: () => apiFetchWithError<MyQuests>("/me/quests", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
```

(import `MyQuests`.) In `api/use-achievements.ts`: `export const useMyQuests = () => useQuery(myQuestsQuery(useAccessToken()));`. In `index.ts`, export `MY_QUESTS_KEY`, `useMyQuests`, `questState`, `type QuestState`.

- [ ] **Step 4: Run.** `npx vitest run src/entities/achievement && npx tsc --noEmit && npx eslint src/entities/achievement` → PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/types/api.ts web/src/entities/achievement
git commit -m "web: сущность ачивок — состояние задания и мои взятые задания"
```

---

### Task 10: Web — «Взять» / «Отказаться» on the cards, «Микс-игрок» soon, icons, texts

**Files:**
- Create: `web/public/icons/achievements/{owl,books,magnifying-glass-tilted-left,joker,newspaper,television,popcorn}.svg`
- Create: `web/src/features/take-quest/{index.ts, model/use-toggle-quest.ts, ui/take-quest-button.tsx, ui/drop-quest-link.tsx}`
- Create: `web/src/widgets/achievements/ui/quest-side.tsx`
- Modify: `web/src/widgets/achievements/ui/achievement-card.tsx`, `achievements-header.tsx`, `web/messages/ru.json`, `web/messages/en.json`

- [ ] **Step 1: Icons.** Download into a fresh folder, check, then copy in:

```bash
mkdir -p /private/tmp/claude-501/quest-icons && cd /private/tmp/claude-501/quest-icons
for n in owl books magnifying-glass-tilted-left joker newspaper television popcorn; do
  curl -sf "https://api.iconify.design/fluent-emoji/$n.svg" -o "$n.svg" || echo "MISSING $n"
done
grep -L "<svg" *.svg; grep -l "<script\|onload=\|href=\"http" *.svg   # both must print nothing
ls | wc -l   # 7
cp *.svg $WT/web/public/icons/achievements/
```

`LICENSE.md` there already covers every icon named in the catalog.

- [ ] **Step 2: Feature `take-quest`.** `model/use-toggle-quest.ts`:

```ts
"use client";
// «Взять» / «Отказаться»: POST /me/quests/:key/take | drop; my achievements get the new row, my quests are refetched.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MY_ACHIEVEMENTS_KEY, MY_QUESTS_KEY } from "@/entities/achievement";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyAchievements, QuestToggle } from "@/types/api";

export const useToggleQuest = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, take }: { key: string; take: boolean }) =>
      apiFetchWithError<QuestToggle>(`/me/quests/${encodeURIComponent(key)}/${take ? "take" : "drop"}`, token, { method: "POST" }),
    onSuccess: ({ item }) => {
      qc.setQueryData<MyAchievements>(MY_ACHIEVEMENTS_KEY, (old) =>
        old ? { ...old, items: [...old.items.filter((i) => i.key !== item.key), item] } : old,
      );
      void qc.invalidateQueries({ queryKey: MY_QUESTS_KEY });
    },
  });
};
```

`ui/take-quest-button.tsx`:

```tsx
"use client";
// «Взять» on a quest card (design dcNNcTIh2C `.btn`): an accent pill; a guest goes to sign-in.
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { goToSignIn } from "@/shared/api";
import { useToggleQuest } from "../model/use-toggle-quest";

export type TakeQuestButtonProps = { questKey: string; title: string };

export const TakeQuestButton = ({ questKey, title }: TakeQuestButtonProps) => {
  const t = useTranslations("achievements");
  const { status } = useSession();
  const toggle = useToggleQuest();
  return (
    <button
      type="button"
      aria-label={t("takeLabel", { title })}
      disabled={toggle.isPending}
      className={cn(pill({ size: "sm" }), "h-7 shrink-0 px-3 text-xs font-bold disabled:opacity-60")}
      onClick={() => (status === "authenticated" ? toggle.mutate({ key: questKey, take: true }) : goToSignIn())}
    >
      {t("take")}
    </button>
  );
};
```

`ui/drop-quest-link.tsx`:

```tsx
"use client";
// «Отказаться» under the counter of a taken quest: progress stays, counting stops until «Взять» again.
import { useTranslations } from "next-intl";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useToggleQuest } from "../model/use-toggle-quest";

export type DropQuestLinkProps = { questKey: string; title: string };

export const DropQuestLink = ({ questKey, title }: DropQuestLinkProps) => {
  const t = useTranslations("achievements");
  const toggle = useToggleQuest();
  return (
    <button
      type="button"
      aria-label={t("dropLabel", { title })}
      disabled={toggle.isPending}
      className={cn("rounded text-[11px] font-semibold text-muted-foreground hover:text-foreground disabled:opacity-60", FOCUS_RING)}
      onClick={() => toggle.mutate({ key: questKey, take: false })}
    >
      {t("drop")}
    </button>
  );
};
```

`index.ts`: `// web/src/features/take-quest/index.ts — «Взять» / «Отказаться» on a quest card.` plus exports of `TakeQuestButton`, `DropQuestLink`, `useToggleQuest`.

- [ ] **Step 3: Card.** Create `widgets/achievements/ui/quest-side.tsx`:

```tsx
"use client";
// The right side of a quest card (design dcNNcTIh2C / whC6hHSmBT): «Взять» / «N / M» + «Отказаться» / «скоро».
import { useFormatter, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { DropQuestLink, TakeQuestButton } from "@/features/take-quest";
import type { CardProgress, QuestState } from "@/entities/achievement";

export type QuestSideProps = { state: "take" | "taken" | "soon"; questKey: string; title: string; count: CardProgress["count"] };

export const QuestSide = ({ state, questKey, title, count }: QuestSideProps) => {
  const t = useTranslations("achievements");
  const format = useFormatter();
  if (state === "soon") {
    return <span className="shrink-0 whitespace-nowrap font-display text-xs font-bold text-muted-foreground">{t("soon")}</span>;
  }
  if (state === "take") return <TakeQuestButton questKey={questKey} title={title} />;
  return (
    <span className="flex shrink-0 flex-col items-end gap-1">
      {count && (
        <span className="whitespace-nowrap font-display text-xs font-bold">
          {formatNumber(format, count.value)} / {formatNumber(format, count.target)}
        </span>
      )}
      <DropQuestLink questKey={questKey} title={title} />
    </span>
  );
};

/** States drawn by QuestSide; the rest fall back to the card's usual side. */
export const isQuestSide = (s: QuestState): s is QuestSideProps["state"] => s === "take" || s === "taken" || s === "soon";
```

In `achievement-card.tsx`:
- import `questState` from `@/entities/achievement` and `{ QuestSide, isQuestSide }` from `./quest-side`;
- compute `const quest = questState(item, mine);`;
- `dim` becomes `(!p.started && !p.received) || quest === "soon"`;
- the `<li>` border: `(p.isNew || quest === "taken") && "border-brand/45"` (design `.a.on`);
- replace `<Side … />` with:

```tsx
      {isQuestSide(quest) ? (
        <QuestSide state={quest} questKey={item.key} title={title} count={p.count} />
      ) : (
        <Side p={p} hidden={hidden} reached={p.tier > 0 ? steps[p.tier - 1] : null} countdown={countdown} />
      )}
```

Update the header comment: «… and on the right the counter / «через N дней» / «✓ получено» / «—» / «???»; quests: «Взять» / «N / M + Отказаться» / «скоро» (quest-side.tsx).»

In `achievements-header.tsx`, the `t.rich("lead", …)` map gets:

```tsx
            take: (c) => <span className="rounded-full bg-brand/14 px-2 py-px text-[10.5px] font-bold text-brand-text">{c}</span>,
```

- [ ] **Step 4: Messages.** In `ru.json` → `achievements`:
  - `"lead"`: the current text + ` Задания с пометкой <take>Взять</take> считаются только после нажатия.`;
  - `"leadShort"`: `"Только заслужить: значок на витрине профиля и очки за каждый уровень. «Взять» — задание считается после нажатия."`;
  - new keys `"take": "Взять"`, `"drop": "Отказаться"`, `"soon": "скоро"`, `"takeLabel": "Взять задание «{title}»"`, `"dropLabel": "Отказаться от задания «{title}»"`;
  - `sections.LEARNING` = `{ "title": "Обучение", "note": "квизы, правила, словарь", "noteShort": "квизы, словарь" }`;
  - new `sections.SITE` = `{ "title": "Сайт и серии", "note": "читать, смотреть, болеть", "noteShort": "читать, смотреть" }`, placed before `SPECIAL`.

  In `en.json` the same keys:
  - lead tail ` Challenges marked <take>Take</take> count only after you press it.`;
  - leadShort `"Earned only: a badge for your profile and points for every level. «Take» — counted once you press it."`;
  - `"take": "Take"`, `"drop": "Drop"`, `"soon": "soon"`, `"takeLabel": "Take the challenge «{title}»"`, `"dropLabel": "Drop the challenge «{title}»"`;
  - LEARNING `"quizzes, rules, glossary"` / `"quizzes, glossary"`;
  - SITE `{ "title": "Site and series", "note": "read, watch, follow live", "noteShort": "read, watch" }`.

- [ ] **Step 5: Run.** `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint` → PASS (messages parity included). Check `wc -l` of the changed `.tsx`: each ≤ 200.

- [ ] **Step 6: Commit**

```bash
git add web/public/icons/achievements web/src/features/take-quest web/src/widgets/achievements web/messages/ru.json web/messages/en.json
git commit -m "web: кнопки «Взять» / «Отказаться» на карточках заданий, «Микс-игрок» скоро, раздел «Сайт и серии»"
```

---

### Task 11: Web — quest marks, the pure model (queue, dwell, targets)

**Files:**
- Create: `web/src/features/quest-marks/model/queue.ts` (+ test), `model/dwell.ts` (+ test), `lib/targets.ts` (+ test)

- [ ] **Step 1: Write the failing tests.**

`model/queue.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { EMPTY_QUEUE, MAX_BATCH, dropBatch, enqueue, mskDay, nextBatch, parseQueue, settle } from "./queue";

const t0 = Date.parse("2026-12-13T10:00:00Z");
const m = (ref: string) => ({ key: "reader", ref });

describe("queue", () => {
  it("adds a mark once: not while pending, not once sent today", () => {
    let s = enqueue(EMPTY_QUEUE, m("p1"), t0);
    s = enqueue(s, m("p1"), t0 + 1);
    expect(s.pending.map((x) => x.ref)).toEqual(["p1"]);
    s = settle(s, nextBatch(s));
    expect(s).toMatchObject({ day: "2026-12-13", sent: ["reader|p1"], pending: [] });
    expect(enqueue(s, m("p1"), t0 + 2).pending).toEqual([]);
  });
  it("a new MSK day forgets what was sent and drops marks older than 3 days", () => {
    const s = { day: "2026-12-10", sent: ["reader|p1"], pending: [{ ...m("old"), at: t0 - 4 * 86_400_000 }, { ...m("p2"), at: t0 - 3600_000 }] };
    const r = enqueue(s, m("p1"), t0);
    expect(r.day).toBe("2026-12-13");
    expect(r.pending.map((x) => x.ref)).toEqual(["p2", "p1"]);
  });
  it("batches of at most MAX_BATCH; settle and drop remove only the batch", () => {
    let s = EMPTY_QUEUE;
    for (let i = 0; i < 25; i++) s = enqueue(s, m(`p${i}`), t0);
    const b = nextBatch(s);
    expect(b).toHaveLength(MAX_BATCH);
    expect(settle(s, b).pending).toHaveLength(5);
    expect(dropBatch(s, b)).toMatchObject({ sent: [], pending: expect.any(Array) });
    expect(dropBatch(s, b).pending).toHaveLength(5);
  });
  it("MSK day and a safe parse", () => {
    expect(mskDay(Date.parse("2026-12-13T21:30:00Z"))).toBe("2026-12-14");
    expect(parseQueue(null)).toEqual(EMPTY_QUEUE);
    expect(parseQueue("{bad")).toEqual(EMPTY_QUEUE);
    expect(parseQueue(JSON.stringify({ day: 1 }))).toEqual(EMPTY_QUEUE);
    const ok = { day: "2026-12-13", sent: ["a|b"], pending: [{ key: "reader", ref: "p1", at: t0 }] };
    expect(parseQueue(JSON.stringify(ok))).toEqual(ok);
  });
});
```

`model/dwell.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { DWELL_START, dwellStep } from "./dwell";

describe("dwellStep", () => {
  it("adds time between visible ticks only", () => {
    let d = dwellStep(DWELL_START, 1000, true);
    d = dwellStep(d, 2000, true);
    d = dwellStep(d, 3000, false); // hidden: nothing, and the next visible tick starts afresh
    d = dwellStep(d, 9000, true);
    d = dwellStep(d, 10000, true);
    expect(d.ms).toBe(2000);
  });
  it("a long gap (sleep, a throttled tab) counts as nothing", () => {
    const d = dwellStep(dwellStep(DWELL_START, 0, true), 60_000, true);
    expect(d.ms).toBe(0);
  });
});
```

`lib/targets.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { activeTargets, festivalTargets, isNightMsk, postTargets, ruleTargets, streamTargets, termTargets } from "./targets";

const day = Date.parse("2026-12-13T10:00:00Z");
const night = Date.parse("2026-12-12T23:30:00Z"); // 02:30 MSK

describe("targets", () => {
  it("per page", () => {
    expect(postTargets("p1")).toEqual([{ key: "reader", ref: "p1", dwellMs: 15_000, sentinel: true }]);
    expect(streamTargets("s1", false)).toEqual([]);
    expect(streamTargets("s1", true).map((t) => [t.key, t.ref, t.dwellMs])).toEqual([["viewer", "s1", 120_000], ["night-session", "s:s1", 300_000]]);
    expect(festivalTargets("f1", "UPCOMING")).toEqual([]);
    expect(festivalTargets("f1", "ONGOING").map((t) => [t.key, t.ref, t.dwellMs])).toEqual([["fan-live", "f1", 60_000], ["night-session", "f:f1", 300_000]]);
    expect(ruleTargets("omaha")[0]).toMatchObject({ key: "all-rules", dwellMs: 20_000 });
    expect(termTargets("nuts")[0]).toMatchObject({ key: "glossary", dwellMs: 5_000 });
  });
  it("only taken quests; night ones only 02:00–06:00 MSK", () => {
    const ts = streamTargets("s1", true);
    expect(activeTargets(ts, new Set(["viewer"]), night).map((t) => t.key)).toEqual(["viewer"]);
    expect(activeTargets(ts, new Set(["viewer", "night-session"]), day).map((t) => t.key)).toEqual(["viewer"]);
    expect(activeTargets(ts, new Set(["viewer", "night-session"]), night).map((t) => t.key)).toEqual(["viewer", "night-session"]);
    expect(activeTargets(ts, new Set(), night)).toEqual([]);
    expect([Date.parse("2026-12-12T22:59:00Z"), Date.parse("2026-12-13T03:00:00Z")].map(isNightMsk)).toEqual([false, false]);
  });
});
```

Run `cd $WT/web && npx vitest run src/features/quest-marks` → FAIL.

- [ ] **Step 2: Implement.**

`model/queue.ts`:

```ts
// web/src/features/quest-marks/model/queue.ts — the localStorage retry queue of quest marks (pure). `sent`: ids sent
// today (MSK date) — the client-side dedupe, so a reread never resends (the server dedupes forever anyway).
export const MAX_BATCH = 20;
const MAX_PENDING = 100;
const MAX_SENT = 500;
const PENDING_TTL_MS = 3 * 86_400_000;
const MSK_MS = 3 * 3600_000;

export type QuestMark = { key: string; ref: string; at: number };
export type QueueState = { day: string; sent: string[]; pending: QuestMark[] };
export const EMPTY_QUEUE: QueueState = { day: "", sent: [], pending: [] };

const idOf = (m: { key: string; ref: string }) => `${m.key}|${m.ref}`;
export const mskDay = (now: number): string => new Date(now + MSK_MS).toISOString().slice(0, 10);

/** A new MSK day forgets `sent`; marks older than 3 days are dropped. */
export const rollDay = (s: QueueState, now: number): QueueState => {
  const pending = s.pending.filter((m) => now - m.at < PENDING_TTL_MS);
  const day = mskDay(now);
  return s.day === day && pending.length === s.pending.length ? s : { day, sent: s.day === day ? s.sent : [], pending };
};

export const enqueue = (s: QueueState, m: { key: string; ref: string }, now: number): QueueState => {
  const r = rollDay(s, now);
  const id = idOf(m);
  if (r.sent.includes(id) || r.pending.some((p) => idOf(p) === id)) return r;
  return { ...r, pending: [...r.pending, { key: m.key, ref: m.ref, at: now }].slice(-MAX_PENDING) };
};

export const nextBatch = (s: QueueState): QuestMark[] => s.pending.slice(0, MAX_BATCH);

/** The server answered the batch: every status is final, so it moves to `sent`. */
export const settle = (s: QueueState, batch: QuestMark[]): QueueState => {
  const done = new Set(batch.map(idOf));
  return { ...s, pending: s.pending.filter((m) => !done.has(idOf(m))), sent: [...s.sent, ...done].slice(-MAX_SENT) };
};

/** The server refused the batch for good (400, 403): forget it. */
export const dropBatch = (s: QueueState, batch: QuestMark[]): QueueState => {
  const done = new Set(batch.map(idOf));
  return { ...s, pending: s.pending.filter((m) => !done.has(idOf(m))) };
};

const isMark = (x: unknown): x is QuestMark =>
  !!x && typeof (x as QuestMark).key === "string" && typeof (x as QuestMark).ref === "string" && typeof (x as QuestMark).at === "number";

export const parseQueue = (raw: string | null): QueueState => {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<QueueState> | null;
    if (!v || typeof v.day !== "string" || !Array.isArray(v.sent) || !Array.isArray(v.pending)) return EMPTY_QUEUE;
    return { day: v.day, sent: v.sent.filter((x): x is string => typeof x === "string"), pending: v.pending.filter(isMark) };
  } catch {
    return EMPTY_QUEUE;
  }
};
```

`model/dwell.ts`:

```ts
// web/src/features/quest-marks/model/dwell.ts — time spent on a page while it is visible (pure). Ticks every second;
// only the time between two counting ticks is added, and a gap over MAX_GAP_MS (sleep, a throttled background tab) adds 0.
export const TICK_MS = 1000;
const MAX_GAP_MS = 5000;

export type Dwell = { ms: number; last: number | null };
export const DWELL_START: Dwell = { ms: 0, last: null };

export const dwellStep = (d: Dwell, now: number, counting: boolean): Dwell => {
  if (!counting) return { ms: d.ms, last: null };
  const gap = d.last === null ? 0 : now - d.last;
  return { ms: d.ms + (gap > 0 && gap <= MAX_GAP_MS ? gap : 0), last: now };
};
```

`lib/targets.ts`:

```ts
// web/src/features/quest-marks/lib/targets.ts — what each page can mark, and the minimum time on it (pure).
// Client-side dwell is enough: rewards are tiny; the server checks refs, live status, night hours, dedupe and caps.
import type { QuestKey } from "@/types/api";

export type QuestTarget = {
  key: QuestKey;
  ref: string;
  /** visible time needed on the page */
  dwellMs: number;
  /** also needs the end of the text seen (the sentinel) */
  sentinel?: boolean;
  /** only 02:00–06:00 MSK («Ночная сессия»; the server re-checks with its own clock) */
  night?: boolean;
};

export const READ_MS = 15_000;
export const WATCH_MS = 120_000;
export const LIVE_MS = 60_000;
export const NIGHT_MS = 300_000;
export const RULES_MS = 20_000;
export const TERM_MS = 5_000;

export const postTargets = (postId: string): QuestTarget[] => [{ key: "reader", ref: postId, dwellMs: READ_MS, sentinel: true }];

export const streamTargets = (streamId: string, isLive: boolean): QuestTarget[] =>
  isLive
    ? [
        { key: "viewer", ref: streamId, dwellMs: WATCH_MS },
        { key: "night-session", ref: `s:${streamId}`, dwellMs: NIGHT_MS, night: true },
      ]
    : [];

/** A festival page: «Болельщик» and «Ночная сессия» while it runs (the server also needs its live coverage on). */
export const festivalTargets = (festivalId: string, status: string): QuestTarget[] =>
  status === "ONGOING"
    ? [
        { key: "fan-live", ref: festivalId, dwellMs: LIVE_MS },
        { key: "night-session", ref: `f:${festivalId}`, dwellMs: NIGHT_MS, night: true },
      ]
    : [];

export const ruleTargets = (game: string): QuestTarget[] => [{ key: "all-rules", ref: game, dwellMs: RULES_MS }];
export const termTargets = (term: string): QuestTarget[] => [{ key: "glossary", ref: term, dwellMs: TERM_MS }];

export const isNightMsk = (now: number): boolean => {
  const h = new Date(now + 3 * 3600_000).getUTCHours();
  return h >= 2 && h < 6;
};

/** The targets to track now: taken quests only, night ones only at night. */
export const activeTargets = (targets: QuestTarget[], taken: ReadonlySet<string>, now: number): QuestTarget[] =>
  targets.filter((t) => taken.has(t.key) && (!t.night || isNightMsk(now)));
```

- [ ] **Step 3: Run.** `npx vitest run src/features/quest-marks && npx tsc --noEmit && npx eslint src/features/quest-marks` → PASS.

- [ ] **Step 4: Commit**

```bash
git add web/src/features/quest-marks
git commit -m "web: отметки заданий — очередь, время на странице, цели страниц (чистые функции)"
```

---

### Task 12: Web — quest marks at runtime: store, flusher, tracker, plate

**Files:**
- Create: `web/src/features/quest-marks/{index.ts, model/store.ts, model/use-quest-flusher.ts, model/use-quest-track.ts, ui/quest-track.tsx, ui/quest-plate.tsx, ui/quest-marks-flusher.tsx}`
- Modify: `web/src/app/[locale]/layout.tsx`, `web/messages/ru.json`, `web/messages/en.json`

- [ ] **Step 1: Store.** `model/store.ts`:

```ts
// web/src/features/quest-marks/model/store.ts — the queue in localStorage (one per signed-in account) and the last
// answer for each mark (for the plate). Plain fetch only: no sendBeacon, no unload handlers — what isn't sent stays
// in the queue and goes with the next flush (timer) or the next visit.
import { ApiError, apiFetchWithError } from "@/lib/api";
import type { QuestMarkResult, QuestMarksResult } from "@/types/api";
import { dropBatch, enqueue, nextBatch, parseQueue, rollDay, settle, type QueueState } from "./queue";

/** Fired after a mark is queued: the flusher sends it at once. */
export const MARK_EVENT = "pl:quest-mark";
const storageKey = (uid: string) => `pl:quest-marks:${uid}`;

const load = (uid: string): QueueState => {
  try {
    return parseQueue(localStorage.getItem(storageKey(uid)));
  } catch {
    return parseQueue(null);
  }
};
const save = (uid: string, s: QueueState) => {
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(s));
  } catch {
    // storage full or blocked: the mark is lost, nothing else breaks
  }
};

export const addMark = (uid: string, m: { key: string; ref: string }) => {
  save(uid, enqueue(load(uid), m, Date.now()));
  window.dispatchEvent(new Event(MARK_EVENT));
};

const results = new Map<string, QuestMarkResult>();
const listeners = new Set<() => void>();
let version = 0;
export const subscribeResults = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const resultsVersion = () => version;
export const resultFor = (key: string, ref: string) => results.get(`${key}|${ref}`);

let inFlight = false;

/** Sends one batch. `retry`: nothing was answered (offline, 401, 429, 5xx) — the batch stays queued. */
export async function flushMarks(uid: string, token: string): Promise<{ state: "idle" | "sent" | "retry"; results: QuestMarkResult[] }> {
  if (inFlight) return { state: "idle", results: [] };
  const batch = nextBatch(rollDay(load(uid), Date.now()));
  if (batch.length === 0) return { state: "idle", results: [] };
  inFlight = true;
  try {
    const r = await apiFetchWithError<QuestMarksResult>("/me/quests/marks", token, {
      method: "POST",
      body: JSON.stringify({ items: batch.map(({ key, ref }) => ({ key, ref })) }),
    });
    save(uid, settle(load(uid), batch));
    for (const x of r.results) results.set(`${x.key}|${x.ref}`, x);
    version++;
    listeners.forEach((f) => f());
    return { state: "sent", results: r.results };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 400 || e.status === 403)) {
      save(uid, dropBatch(load(uid), batch));
      return { state: "sent", results: [] };
    }
    return { state: "retry", results: [] };
  } finally {
    inFlight = false;
  }
}
```

- [ ] **Step 2: Flusher.** `model/use-quest-flusher.ts`:

```ts
"use client";
// Sends queued marks: on load (what the last visit left), right after a new mark, and every 20 s while the tab is
// visible. After an answer: my achievements and quests are refetched; points too when a tier paid.
import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { MY_ACHIEVEMENTS_KEY, MY_QUESTS_KEY } from "@/entities/achievement";
import { MY_POINTS_KEY } from "@/entities/points";
import { MARK_EVENT, flushMarks } from "./store";

const FLUSH_MS = 20_000;

export const useQuestFlusher = () => {
  const { data } = useSession();
  const uid = data?.user?.id;
  const token = data?.accessToken;
  const qc = useQueryClient();
  useEffect(() => {
    if (!uid || !token) return;
    const run = async () => {
      const { results } = await flushMarks(uid, token);
      if (results.length === 0) return;
      void qc.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
      if (results.some((r) => r.points > 0)) void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
      if (results.some((r) => r.status === "not_taken" || r.status === "finished" || r.points > 0)) {
        void qc.invalidateQueries({ queryKey: MY_QUESTS_KEY });
      }
    };
    void run();
    const timer = setInterval(() => document.visibilityState === "visible" && void run(), FLUSH_MS);
    const now = () => void run();
    window.addEventListener(MARK_EVENT, now);
    return () => {
      clearInterval(timer);
      window.removeEventListener(MARK_EVENT, now);
    };
  }, [uid, token, qc]);
};
```

Check that `MY_POINTS_KEY` is exported by `@/entities/points` (it is used by `features/daily-checkin`).

`ui/quest-marks-flusher.tsx`:

```tsx
"use client";
// Mounted once in the locale layout: sends queued quest marks (see use-quest-flusher.ts). Renders nothing.
import { useQuestFlusher } from "../model/use-quest-flusher";

export const QuestMarksFlusher = () => {
  useQuestFlusher();
  return null;
};
```

`app/[locale]/layout.tsx`: `import { QuestMarksFlusher } from "@/features/quest-marks";` and `<QuestMarksFlusher />` right after `<ReferralClaim />`.

- [ ] **Step 3: Tracker.** `model/use-quest-track.ts`:

```ts
"use client";
// Tracks this page's targets for the quests I took: visible time (dwell.ts) and, for reading, the end of the text seen
// (a sentinel). A target done is queued once per page view (the queue dedupes per day, the server forever).
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useSession } from "next-auth/react";
import { useMyQuests } from "@/entities/achievement";
import { useSentinel } from "@/shared/lib";
import { activeTargets, type QuestTarget } from "../lib/targets";
import { DWELL_START, TICK_MS, dwellStep, type Dwell } from "./dwell";
import { addMark } from "./store";

export const useQuestTrack = (targets: QuestTarget[]) => {
  const uid = useSession().data?.user?.id;
  const { data } = useMyQuests();
  const taken = useMemo(() => new Set((data?.taken ?? []).map((q) => q.key)), [data]);
  const seen = useRef(false);
  const sentinelRef = useSentinel(useCallback(() => { seen.current = true; }, []), "0px");
  const list = useRef(targets);
  useEffect(() => {
    list.current = targets; // the latest targets for the interval, without restarting it (refs aren't written during render)
  });
  const ids = targets.map((t) => `${t.key}|${t.ref}`).join(",");

  useEffect(() => {
    seen.current = false;
    if (!uid || taken.size === 0) return;
    const dwell = new Map<string, Dwell>();
    const done = new Set<string>();
    const timer = setInterval(() => {
      const now = Date.now();
      const visible = document.visibilityState === "visible";
      for (const t of activeTargets(list.current, taken, now)) {
        const id = `${t.key}|${t.ref}`;
        if (done.has(id)) continue;
        const d = dwellStep(dwell.get(id) ?? DWELL_START, now, visible);
        dwell.set(id, d);
        if (d.ms >= t.dwellMs && (!t.sentinel || seen.current)) {
          done.add(id);
          addMark(uid, { key: t.key, ref: t.ref });
        }
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [uid, taken, ids]);

  return { sentinelRef: targets.some((t) => t.sentinel) ? sentinelRef : undefined };
};
```

(The sentinel observer has root = viewport, which also covers the scrolling column of the post modal: an IntersectionObserver clips by scrolling ancestors.)

`ui/quest-plate.tsx`:

```tsx
"use client";
// «Засчитано в «Читатель» · 12 / 20» — one small line once the server counted this page's mark (so only for users who
// took the quest). Nothing for any other answer.
import { useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useAchievements } from "@/entities/achievement";
import { cn } from "@/lib/utils";
import type { QuestTarget } from "../lib/targets";
import { resultFor, resultsVersion, subscribeResults } from "../model/store";

export type QuestPlateProps = { targets: QuestTarget[]; className?: string };

export const QuestPlate = ({ targets, className }: QuestPlateProps) => {
  const t = useTranslations("quests");
  const en = useLocale() === "en";
  useSyncExternalStore(subscribeResults, resultsVersion, () => 0);
  const { data: catalog } = useAchievements();
  const counted = targets.map((x) => resultFor(x.key, x.ref)).filter((r) => r?.status === "counted");
  if (!catalog || counted.length === 0) return null;
  return (
    <div className={cn("flex flex-col items-start gap-1.5", className)}>
      {counted.map((r) => {
        const a = catalog.items.find((i) => i.key === r!.key);
        if (!a) return null;
        const title = (en ? a.titleEn : a.title) ?? "";
        return (
          <p
            key={r!.key}
            role="status"
            className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-brand/30 bg-brand/8 px-3 py-1 text-xs font-semibold text-brand-text"
          >
            <span aria-hidden>✓</span>
            {t("plate", { title, value: Math.min(r!.progress, r!.target), target: r!.target })}
            {r!.points > 0 && t("platePoints", { points: r!.points })}
          </p>
        );
      })}
    </div>
  );
};
```

`ui/quest-track.tsx`:

```tsx
"use client";
// Put at the end of a post / stream / festival / rules / term page: tracks the quests I took (use-quest-track.ts) and
// shows the plate. Renders nothing visible for a guest or without taken quests.
import type { QuestTarget } from "../lib/targets";
import { useQuestTrack } from "../model/use-quest-track";
import { QuestPlate } from "./quest-plate";

export type QuestTrackProps = { targets: QuestTarget[]; className?: string };

export const QuestTrack = ({ targets, className }: QuestTrackProps) => {
  const { sentinelRef } = useQuestTrack(targets);
  return (
    <>
      {sentinelRef && <div ref={sentinelRef} aria-hidden className="h-px" />}
      <QuestPlate targets={targets} className={className} />
    </>
  );
};
```

`index.ts`:

```ts
// web/src/features/quest-marks/index.ts — activity marks of taken quests: the page tracker + plate, the global flusher.
export { QuestTrack } from "./ui/quest-track";
export { QuestMarksFlusher } from "./ui/quest-marks-flusher";
export { festivalTargets, postTargets, ruleTargets, streamTargets, termTargets, type QuestTarget } from "./lib/targets";
```

- [ ] **Step 4: Messages.** New top-level `"quests"`. RU: `{ "plate": "Засчитано в «{title}» · {value} / {target}", "platePoints": " · +{points, plural, one {# очко} few {# очка} many {# очков} other {# очка}}" }`. EN: `{ "plate": "Counted for «{title}» · {value} / {target}", "platePoints": " · +{points, plural, one {# point} other {# points}}" }`.

- [ ] **Step 5: Run.** `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint` → PASS.

- [ ] **Step 6: Commit**

```bash
git add web/src/features/quest-marks "web/src/app/[locale]/layout.tsx" web/messages/ru.json web/messages/en.json
git commit -m "web: отметки заданий — очередь в localStorage с повтором по таймеру, трекер страницы и плашка «Засчитано»"
```

---

### Task 13: Web — trackers on the pages

**Files:**
- Modify: `web/src/app/[locale]/posts/[slug]/post-page-view.tsx`, `web/src/widgets/post-modal/ui/post-sheet-desktop.tsx`, `post-sheet-mobile.tsx`, `web/src/app/[locale]/streams/[slug]/page.tsx`, `web/src/app/[locale]/events/[slug]/page.tsx`, `web/src/app/[locale]/learn/[game]/page.tsx`, `web/src/app/[locale]/learn/glossary/[term]/page.tsx`

- [ ] **Step 1: Post page** (server component; the tracker is a client island). In `post-page-view.tsx`, `import { QuestTrack, postTargets } from "@/features/quest-marks";`. Right after `<PostExtras post={post} />`, inside the text column:

```tsx
        <QuestTrack targets={postTargets(post.id)} className="mt-4" />
```

- [ ] **Step 2: Post modal (reading in the feed).** In `post-sheet-desktop.tsx`, after `{full && <PostExtras post={full} />}`:

```tsx
            <QuestTrack targets={postTargets(post.id)} className="mt-4" />
```

In `post-sheet-mobile.tsx`, the same line after its `{full && <PostExtras post={full} />}`. Import from `@/features/quest-marks` (widget → feature is allowed). The modal and the page never render together, and the queue dedupes `reader|<id>` per day anyway. Prev/next in the modal changes `post.id`, so the tracker restarts for the new post (the effect depends on the target ids).

- [ ] **Step 3: Stream page.** In `streams/[slug]/page.tsx`, after `<StreamView … />`:

```tsx
      <div className={PAGE}>
        <QuestTrack targets={streamTargets(s.id, s.isLive)} className="-mt-10 mb-10" />
      </div>
```

Import `PAGE` from `@/lib/ui` if it isn't imported. `stream-view.tsx` is already 220 lines and is not touched. `isLive` comes from the ISR page (30 s): a stream that just ended may still send a mark, and the server answers `not_live`.

- [ ] **Step 4: Festival page.** In `events/[slug]/page.tsx`, after `<FestivalView … />`:

```tsx
      <div className={PAGE}>
        <QuestTrack targets={festivalTargets(f.id, f.status)} className="mb-10" />
      </div>
```

`f.status` is the date phase (ONGOING while it runs). Live coverage is checked by the server: a festival without it gives `not_live`, and nothing is shown.

- [ ] **Step 5: Rules and terms.** In `learn/[game]/page.tsx`, after `<LearnPageView … />`: `<div className={PAGE}><QuestTrack targets={ruleTargets(game)} className="mb-10" /></div>`. In `learn/glossary/[term]/page.tsx`, wrap the return in a fragment and add the same with `termTargets(slug)` after `<TermView … />`. Import `PAGE` from `@/lib/ui`.

- [ ] **Step 6: Run.** `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint` → PASS. `npx next build` must still prerender the learn pages and glossary terms as static: the tracker is a client island and reads nothing on the server.

- [ ] **Step 7: Commit**

```bash
git add "web/src/app/[locale]/posts/[slug]/post-page-view.tsx" web/src/widgets/post-modal/ui/post-sheet-desktop.tsx web/src/widgets/post-modal/ui/post-sheet-mobile.tsx "web/src/app/[locale]/streams/[slug]/page.tsx" "web/src/app/[locale]/events/[slug]/page.tsx" "web/src/app/[locale]/learn/[game]/page.tsx" "web/src/app/[locale]/learn/glossary/[term]/page.tsx"
git commit -m "web: трекеры заданий на посте (страница и модалка), стриме, серии, правилах и термине"
```

---

### Task 14: Final review and browser check

- [ ] **Step 1: Everything green.**
  - `cd $WT/api && npx vitest run && npx tsc --noEmit && npm run contracts && git diff --exit-code ../web/src/types/contracts.d.ts`
  - `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint`

- [ ] **Step 2: Local data check.**
  - Setup: local dev DB (`docker compose -f docker-compose.dev.yml up -d`, `cd api && npx prisma migrate deploy && npm run seed`); API on a free port (`PORT=4100 npm run dev`); web on a free port pointing at it.
  - Signed in, open `/achievements`. Press «Взять» on «Читатель» → `SELECT key, "takenAt", progress FROM "UserAchievement" WHERE "userId" = '<id>' AND key = 'reader';` shows `takenAt`.
  - Open a post, scroll to the end, wait 15 s → the plate «Засчитано в «Читатель» · 1 / 20» appears, and `SELECT * FROM "UserQuestRef"` has one row.
  - Reload → no second request (Network tab), no second row.
  - Open a seed post in the feed modal → it counts too.
  - Go offline (DevTools), read another post, come back online → the mark goes within 20 s.
  - Close the tab with a pending mark, open the site again → it is sent.
  - «Отказаться» → read another post → no request. «Взять» again → progress continues.
  - Mark a seed stream `isLive = true` → `/streams/<slug>` sends «Зритель» after 2 min.
  - `UPDATE "UserAchievement" SET progress = 499, tier = 2 WHERE …` for reader, then read a post → ✓ получено, `takenAt` null, refs deleted, `PointsEntry` `ach:<id>:reader:3` once.

- [ ] **Step 3: Browser** (own Chrome tab, 1280 and 390 against `dcNNcTIh2C` / `whC6hHSmBT`):
  - `/achievements` as a guest: «Взять» buttons, «скоро» on «Микс-игрок», section «Сайт и серии» before «Особые», the lead with the «Взять» chip; «Взять» → sign-in.
  - Signed in: «Получено N из 26», a taken card with accent border, «N / M» and «Отказаться».
  - The plate on post page, modal, stream, rules and term pages.
  - Both locales.
  - Afterwards: stop the servers, close the tab, `rm -rf web/.next`.

- [ ] **Step 4: Whole-branch review** (subagent, given the diff, not this plan's conclusions):
  - double counting paths (dedupe table, client `sent`, ledger keys);
  - marks only while taken and before the last tier;
  - the server clock for night and date;
  - ref validation and the live snapshot TTL;
  - caps;
  - banned users;
  - lock order (a mark locks only the user row; a stake locks market → user, so no new cycle);
  - query counts per mark vs the numbers below;
  - no sendBeacon / unload handlers;
  - FSD imports, i18n parity, a11y of the buttons and the plate (`role="status"`), `.tsx` sizes;
  - migration safety.

- [ ] **Step 5: Fix what the review finds; commit each fix separately.**

---

## Performance at 100k users (one place)

Assumptions: 100k registered users. At a big final, 10k are on the site at once and 20% of them (2 000) took at least one quest.

- **Rows.**
  - `UserAchievement`: +≤ 6 rows per user who ever took a quest. At 20k takers that is ≤ 120k rows. The primary key is `(userId, key)`, and every read is by `userId` + keys.
  - `UserQuestRef`: only for quests in progress; they are deleted at the last tier. Ceiling per user: reader 500 + glossary 100 + viewer 25 + rules 20 + fan-live ~30 + night 1 ≈ 680. A realistic average is ~50 → **~1 M rows at 20k takers**, about 200 B each with the primary key ≈ 200 MB. The theoretical ceiling, everyone near gold on everything, is ~14 M rows ≈ 2.8 GB.
  - Ledger: one `PointsEntry` per tier, ≤ 13 per user for all six quests.
  - Pace: one nullable `paceAt` column on the same `UserAchievement` rows (+8 B a row) — no new rows, no new statements.
- **Requests at the final (10k online, 2k with quests):**
  - Marks are sent only after a dwell: a stream page gives 1 «Зритель» per broadcast (+1 night). Reading gives about 1 mark per post read (≥ 15 s each). Flushes happen only when the queue is non-empty, and 2 000 users × ~1 mark/min ≈ **35 POST/s at peak**.
  - Each POST: auth (cached `resolveUser`), the ref check from memory (the live snapshot is 2 queries/min per process) or one batched primary-key read for posts (mostly cache hits), then one transaction:
    - lock the user row;
    - read the quest rows (1);
    - insert the refs (1);
    - `upsert` the progress (1);
    - update the day counter and `paceAt` (1, the same statement);
    - +2 ledger statements on a tier, +1 select for «Болельщик», +1 delete at the last tier.
  - That is **~5 statements → ~175 statements/s**, all by primary key: well within one Postgres behind PgBouncer.
  - `GET /me/quests`: once per 5 min per signed-in visitor of a tracked page (staleTime, no focus refetch). For 10k online that is ≤ 33 req/s of one primary-key-prefix read.
  - Take/drop: human clicks, negligible.
- **Client:** one 1 s interval per tracked page, only for signed-in users with taken quests, and no network until a target is done. The localStorage queue is ≤ 100 pending + ≤ 500 sent ids (≈ 30 KB worst case).
- **Lock contention:** a mark holds the user's row lock for a few milliseconds; only the same user's own actions (stake, check-in) wait on it.

---

## Open questions for the owner

1. **«Читатель» — which posts count?** The plan counts every published post (TG posts, data posts, newsroom articles), read to the end ≥ 15 s. Should it be only posts with a title (articles written by the newsroom), so one-line TG posts don't count?
2. **«Словарь»: 5 s on a term page, term pages only.** The glossary index shows every definition inline (there is no expandable card), so it doesn't count. OK, or count terms opened from «Термин дня» too (they are links to term pages, so they already count)?
3. **«Ночная сессия» = 5 min on any live stream page or a live-coverage festival page between 02:00 and 06:00 MSK.** We can't tell a final table from any other stream. OK as an approximation?
4. **«Зритель» counts each broadcast once** (channel + start time), so watching your favourite streamer on 25 different days gets gold. OK, or count different channels only?
5. **Daily caps:** reader 30, viewer 6, fan-live 3, night 1, rules 10, glossary 40. Change any?
6. **A mark queued at night but sent after 06:00 (or after midnight for «Болельщик») doesn't count**, because the server clock decides. Marks are sent at once, so this happens only offline. Acceptable?
