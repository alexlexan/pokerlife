# Points shop 5a — Achievements (21 computable from today's data) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-in user earns 21 achievements (tiers bronze → silver → gold, points for every tier) for things they already do on the site: predictions, the daily bonus, the quiz, comments, ❤️ on their comments, friends, follows, profile, bug reports. `/achievements` shows them with progress (guests see the catalog), `/me` shows the three best as medals next to the name, the shop and the header popover link to them, and the points history says «Ачивка: <название>».

**Architecture:** Part 5a of the points roadmap (`docs/superpowers/plans/2026-12-12-points-shop-roadmap.md`, row 5; the owner split row 5 into 5a = this plan, 21 achievements, and 5b = 7 that need new tracking). Design: Doop `dcNNcTIh2C` «Очки — ачивки» (28 cards; 5a shows 21 of them), shop tile in `arHZBVq5K_`, popover row in `Chd2C9loUs`.
- **Catalog in code** (`api/src/lib/achievements/catalog.ts`, like `lib/shop/catalog.ts`): key, display number, section, RU/EN texts, tiers (threshold + points, optional label), fluent-emoji icon, rarity, secret, `goat` flag. Adding a 5b achievement = one catalog entry + one trigger call.
- **Progress is counters, not event logs:** `UserAchievement (userId, key, progress, current, tier, tierAt, updatedAt)`, `@@id([userId, key])`; a row exists only once something counted (≤ 21 rows per user). `progress` never goes down; `current` is the running streak for «Регуляр» and «Снайпер» (`progress` = best run). `User.achievementsAt` marks a user whose rows are complete.
- **Event-driven.** Each trigger updates only its keys for only the users it touches, inside the transaction of the action when the update is an increment (stake, settlement, check-in, quiz, comment), or in a short transaction right after the action when it is a recount (❤️, follows, profile, bug report). Triggers skip users with `achievementsAt = null`.
- **Lazy backfill** (`ensureAchievements`): the first `GET /me/achievements` (and, in the background, the first `GET /me/points` — the header chip calls it on every visit) computes all 20 data-driven keys for that one user with bounded indexed queries, stores them, credits points for tiers already reached and sets `achievementsAt`. No full-table backfill.
- **Points:** every tier reached = `applyPoints` with the new reason `ACHIEVEMENT`, key `ach:<userId>:<key>:<tier>` (unique → never paid twice). No `creditReferrer` call: the inviter's 10% is only for check-ins, the quiz and prediction profit (`lib/points/referral.ts` `ReferralSource`).
- **Two scheduled jobs** in one in-process cron (`api/src/jobs/achievements-cron.ts`, node-cron like `notify-cron.ts`/`streams-cron.ts`), daily 00:10 UTC (was Moscow; 2026-12-13 owner: UTC everywhere): «Год с нами» for users registered on this day in earlier years (range scans on a new `User.createdAt` index), and «Чемпион месяца» for every finished MSK month not processed yet (one grouped query per month, ≤ 100 winners).
- **API:** `GET /achievements` (public catalog), `GET /me/achievements` (my rows + medal per row + revealed secrets + showcase + earned points), history entries get `achievement`. Operator: `nr-admin feedback list | done <id>` (the only way a report becomes «исправлено»).
- **Web (FSD):** `entities/achievement` (queries, medal, showcase, card progress), `widgets/achievements` (the page), `app/[locale]/achievements`, showcase slot in `features/change-avatar`, shop tile, popover row, history text.

**Tech Stack:** Prisma 7 (migration `20261218120000_achievements`), Express 5, zod contracts → `web/src/types/contracts.d.ts`, node-cron 4 (`timezone` option), vitest + `api/test/fakePrisma.ts`; newsroom CLI (`parser/src/newsroom/cli.ts`); Next.js 16, TanStack Query, next-intl, lucide `Medal`; fluent-emoji SVGs (MIT).

---

## Owner amendments 2026-12-13 (override everything below)

- **No GOAT in 5a.** Drop #28 everywhere: no `goat` catalog entry, no `goat` flag, no `GOAT_KEYS`, no GOAT step in `applyUpdates`, no GOAT tests, no `goat.svg`. 5a has **20** achievements; total of all tier points = **4 090**; `rarity: "special"` = #7, #26, #27. Wherever a task below says 21 / 4 690 / GOAT, read 20 / 4 090 / nothing.
- **None of the 20 uses «Взять».** All 20 are counted from data the site already stores. The opt-in «Взять» quests are part 5b only (owner will re-discuss 5b before it starts) — do not build anything for them.
- **Layout:** mockups are in the real site layout — desktop Doop `dcNNcTIh2C` (1280, NavBar + SiteFooter, content in `PAGE` = max-w 1280, md:px-14) and mobile `whC6hHSmBT` (390, MobileHeader + TabBar). Use `PAGE` from `web/src/lib/ui.ts`; verify the page in the browser at 1280 and narrow widths against those two frames.
- **Compact cards** (Doop `dcNNcTIh2C`, reworked by the owner's request): a 3-column grid (2 on tablet, 1 on mobile) of one-line cards, ~60px tall: medal 40px (ring by tier as in «Medal ring»), title + reward line («+40 / +100 / +300», font-display 11px, accent-2) on one row, a one-line muted description that ends with the thresholds («Угадай исходы · 10 / 50 / 200», ellipsis on overflow), a 4px progress bar under it while in progress, and on the right: «22 / 50» (counter), or «✓ получено» (green, all tiers done), or a muted «0 / 1» / «—» when locked. Header: title «Ачивки», lead, and a box «Получено N из 20» + the 3 showcase medals. Secret not earned: «Секретная ачивка» / «Откроется, когда получишь» / «???».
- **Open questions answered** (owner accepted the recommendations): 1) the check-in day stays UTC; 2) hedge = loss; 3) `nr-admin feedback done <id>` also sets the Notion page to «Готово» (find how the feedback Notion mirror is written in `api`/`parser` and reuse it), BUG and DATA both count; 4) GOAT hidden (see above); 5) «Весь фестиваль» has no progress bar, 0/1 only; 6) backfill also runs in the background from `GET /me/points`; 7) «Первые 1000» by current `createdAt` rank is fine.

---

## Decisions (keep them)

- **2026-12-13 owner: UTC everywhere.** The site is international: every time rule of achievements and quests is UTC, like the daily bonus day — day boundaries (daily caps `markDay`, «Болельщик» days, «Ранняя пташка» dates, «Год с нами» dates and its 7-day window, «Весь сезон» year, «Чемпион месяца» month, the client queue day), the hours («Ранняя пташка» before 08:00 UTC, «Ночная сессия» 02:00–06:00 UTC) and the daily job (00:10 UTC). Texts say «UTC». The code listings in the tasks below predate this and still show MSK; the code is the source.

**Scope**
- 21 achievements, design numbers 1–10, 12, 13, 17–22, 26–28. The 7 of part 5b (11 «Ночная сессия», 14 «Все правила», 15 «Словарь», 16 «Микс-игрок», 23 «Читатель», 24 «Зритель», 25 «Болельщик») are not in the catalog and not shown anywhere — no locked placeholders, no «Сайт и серии» section. The page header counts the catalog: «Ачивки — 21 задание». The display number keeps the design numbering (gaps are fine).
- Sections and order: Прогнозы, Регулярность, Обучение, Сообщество, Особые. «Обучение» has only «Знаток» in 5a.
- Total of all tier points = **4 690** (the design's «около 5 000» was for 28); the page lead shows the computed total.

**Rules of each achievement** (thresholds and points are the design's)

| # | key | rule in 5a | tiers → points | trigger |
|---|---|---|---|---|
| 1 | `first-stake` | any stake placed | 1 → 20 | stake |
| 2 | `bullseye` | markets won (see «win» below) | 10/50/200 → 40/100/300 | settlement |
| 3 | `sniper` | best run of won markets in settlement order; a loss resets `current` | 3/5/10 → 40/120/400 | settlement |
| 4 | `against-crowd` | a win where the winning outcome had < 20% of the market's pool | 1 → 80 | settlement |
| 5 | `big-stake` | a win with ≥ 500 points staked in that market (sum of my stakes) | 1 → 60 | settlement |
| 6 | `whole-festival` | stakes on every counted market of one festival with ≥ 2 counted markets (counted = OPEN, CLOSED, RESOLVED) | 1 → 100 | stake |
| 7 | `month-champion` | place in the monthly prediction ranking: top-100 / top-10 / #1 (progress = level 1/2/3) | 40/100/300 | monthly job |
| 8 | `whole-season` | stakes in 5 different festivals within one season = **calendar year, UTC**, by stake date (markets not voided) | 5 → 120 | stake |
| 9 | `regular` | daily bonus on consecutive **check-in days** (the bonus day is the UTC day of `checkin:<user>:<YYYY-MM-DD>`) | 7/30/100 → 20/80/300 | check-in |
| 10 | `early-bird` | daily bonus claimed before 08:00 UTC (entry `createdAt`), 5 times | 5 → 30 | check-in |
| 12 | `anniversary` | one year since `User.createdAt` | 1 → 200 | daily job (+ backfill) |
| 13 | `quiz-master` | a 10/10 run of «Кто выиграл?» (`verifyQuiz` is true only with zero mistakes; the `quiz:<user>` ledger entry exists only after one) | 1 → 20 | quiz |
| 17 | `first-word` | a visible comment | 1 → 10 | comment |
| 18 | `soul` | distinct users who put ❤️ on my VISIBLE comments, me excluded | 10/100/1000 → 20/80/240 | ❤️ on (author's recount) |
| 19 | `recruiter` | invited friends (`referredById` = me, not banned) with ≥ 3 check-in days | 1/5/20 → 40/160/500 | friend's 3rd check-in |
| 20 | `fan` | subscriptions to players (`Subscription.playerId` not null) | 10 → 20 | subscribe |
| 21 | `insider` | steps done at the same time: own avatar (`avatarUrl`), nickname, Telegram linked (`telegramId`) | 3 → 30 | nickname / avatar / Telegram link |
| 22 | `bughunter` | my reports of kind BUG or DATA with status DONE | 1/5 → 60/200 | operator marks DONE |
| 26 | `first-1000` | fewer than 1000 users have an earlier `createdAt` | 1 → 60 | backfill |
| 27 | `run-good` | a win where the winning outcome had < 5% of the pool; **secret** (title/description hidden until earned) | 1 → 200 | settlement |
| 28 | `goat` | every `goat: true` key at its max tier: 1, 2, 3, 4, 5, 6, 7, 8 and 27 | 1 → 600 | after any of those reaches a tier |

- **A «win»** = a RESOLVED market where all my stakes are on the winning outcome. A **hedge** (stakes on the winner and on another outcome) is a loss: it does not count as a win and breaks the streak (otherwise staking on every outcome farms «В точку» and «Снайпер»). A market that refunds (VOID, or nobody backed the winner — `computePayouts().refund`) is neither a win nor a loss.
- **Pool share** = winning outcome's pool / total pool, from the market's stakes at settlement (no stake can be added after close).
- **Monthly ranking** (no monthly ranking existed — the leaderboard is all-time balance, `routes/points.ts`): for UTC month M, per user Σ(`Stake.payout` − `Stake.amount`) over markets RESOLVED with `resolvedAt` in M (the same sum as the user's STAKE + PAYOUT/REFUND ledger entries of those markets); only users with net > 0, not banned; order net desc, then earlier `User.createdAt`; top 100. The job writes it for every ranked user, initialised or not (backfill never computes this key).
- **Earned is earned:** progress and tiers never go down (unlike, unfollow, avatar removed, comment hidden later). Counts that are recomputed take `max(old, new)`.
- **Banned users** get nothing: triggers, recounts, jobs and backfill skip them (no progress, no points). Nothing is retroactive after an unban until the next trigger.
- **Reactions from self** can't exist (403 `own_comment`) and are excluded in the count anyway; **hidden comments** don't count at recount time.
- **Uninitialised users** (`achievementsAt = null`) are skipped by triggers; their backfill later counts the same data from the DB, so nothing is lost or double-counted. Backfill and triggers both take `SELECT … FOR UPDATE` on the user row first, and an increment always runs in the same transaction as the data it counts.
- **No toast.** The triggering responses don't change. `GET /me/achievements` returns `tierAt`; the page highlights cards whose `tierAt` is newer than the previous visit (timestamp in `localStorage["pl:achievements-seen"]`, written when the page unmounts). First visit: nothing highlighted.
- **Showcase** (3 medals on `/me`, computed by the API): earned achievements ordered by medal (special > gold > silver > bronze), then by points earned in it, then by display number.
- **Medal ring:** tier 0 = locked (bronze ring, greyscale, 50%); `rarity: "special"` (#7, #26, #27, #28) = the pink-amber-violet ring once earned; single-tier and max tier = gold; 3 tiers: tier 1 bronze, tier 2 silver; 2 tiers: tier 1 silver.
- **Icons:** fluent-emoji SVGs from `https://api.iconify.design/fluent-emoji/<name>.svg` in `web/public/icons/achievements/`, names exactly as in `dcNNcTIh2C`, with `LICENSE.md` (MIT, Microsoft Fluent Emoji).
- **`/achievements` is public and indexed** (the catalog is the same for everyone, like `/shop`); progress loads on the client. Sitemap: weekly, 0.3.
- **«Багхантер» needs an operator step:** `Feedback.status` is never changed in the DB today (status lives only in the Notion mirror). New `nr-admin feedback list [--status …]` and `nr-admin feedback done <id>` (operator-only) set `DONE` and recount the author.
- **Migration** is additive: enum value, a nullable column, a new table, two indexes. Folder timestamp `20261218120000` (the repo uses hand-picked future timestamps; newest today is `20261217120000_comment_reactions`).
- **Cron switch:** `ACHIEVEMENTS_CRON=off|false|0|no` disables the jobs in a process (default on). The api runs one replica (`ops/DEPLOY.md`); the jobs are idempotent anyway (ledger keys + `max`).

---

## Working directory and conventions

- Worktree: `$WT=/Users/aleks/Documents/PokerLife-ach`, branch `feat/achievements` from `origin/main` 6d5f34df. Never touch `/Users/aleks/Documents/PokerLife` (the newsroom runs use it). `api/node_modules` is a symlink, web deps are installed; for the parser task run `ln -s /Users/aleks/Documents/PokerLife/parser/node_modules $WT/parser/node_modules` (a symlink, nothing in the main copy changes). If `api/.env` / `web/.env.local` are missing, copy them from the main copy with `cp` — never open, print or commit them.
- Stage files by name; commit message ends with a blank line + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never push.
- API: `cd $WT/api && npx vitest run <files> && npx tsc --noEmit`; after contract changes `npm run contracts` (writes `web/src/types/contracts.d.ts`, commit it). Web: `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint`. Parser: `cd $WT/parser && npx vitest run src/newsroom/cli.test.ts src/newsroom/guard.test.ts`.
- FSD per `web/AGENTS.md`: shared → entities → features → widgets → app; slices of one layer never import each other; import a slice through its `index.ts`; arrow components with a named `type XProps`; `.tsx` ≤ 200 lines.
- Route tests use `api/test/fakePrisma.ts`: fixtures per `model.method`, `where`/`orderBy` ignored, `$queryRaw` gets `(sqlText, values)`, `$executeRaw` gets `{ sql, values }`, `$transaction(fn)` runs `fn(db)`. So tests assert on captured args and on the rows a fixture returns. When a route starts calling an achievements hook, mock the hook module in that route's test (`vi.mock`) and assert the call — the hook has its own tests.

## File structure

API
- Modify `api/prisma/schema.prisma`; create `api/prisma/migrations/20261218120000_achievements/migration.sql`.
- Create `api/src/lib/achievements/catalog.ts` (+ test) — the 21 entries, sections, lookups, `GOAT_KEYS`, `TOTAL_POINTS`.
- Create `api/src/lib/achievements/rows.ts` (+ test) — `Row`, `Update`, `tierFor`, `nextRow`.
- Create `api/src/lib/achievements/evaluate.ts` (+ test) — per-trigger rules, Moscow time helpers, anniversary windows, months to run.
- Create `api/src/lib/achievements/medal.ts` (+ test) — `medalOf`, `earnedIn`, `pickShowcase`.
- Create `api/src/lib/achievements/history.ts` (+ test) — backfill rules from past stakes and check-ins.
- Create `api/src/lib/achievements/progress.ts` (+ test) — `lockForAchievements`, `loadRows`, `applyUpdates` (tiers, ledger, GOAT).
- Create `api/src/lib/achievements/counters.ts` — the recount queries shared by backfill and recounts.
- Create `api/src/lib/achievements/backfill.ts` (+ test) — `ensureAchievements`.
- Create `api/src/lib/achievements/on-predictions.ts` (+ test) — `onStakePlaced`, `onMarketSettled`.
- Create `api/src/lib/achievements/on-daily.ts` (+ test) — `onCheckin`, `onQuizPassed`, `onCommentCreated`.
- Create `api/src/lib/achievements/recount.ts` (+ test) — `recount("soul" | "fan" | "insider" | "bughunter", userId)`.
- Create `api/src/lib/achievements/jobs.ts` (+ test) — `runAnniversaries`, `runMonthChampions`; create `api/src/jobs/achievements-cron.ts`; modify `api/src/index.ts`.
- Modify `api/src/lib/points/stake.ts`, `settle.ts`, `checkin.ts`, `referral.ts` (`lockWithInviter` returns the inviter id), `settle.test.ts`.
- Modify `api/src/routes/me.ts` (quiz, profile, avatar, `/me/points` background backfill, mount), `comments.ts`, `subscriptions.ts`, `me-accounts.ts`, `me-activity.ts` and their tests.
- Create `api/src/routes/agent/feedback.ts` (+ test); modify `api/src/routes/agent/index.ts`.
- Create `api/src/contracts/achievements.ts`; modify `api/src/contracts/activity.ts`, `api/src/contracts/index.ts`, `api/test/contractFixtures.ts` if it breaks.
- Create `api/src/lib/achievements/dto.ts`, `api/src/routes/achievements.ts` (+ test), `api/src/routes/me-achievements.ts` (+ test).
- Modify `parser/src/newsroom/cli.ts`, `guard.ts`, `cli.test.ts`, `guard.test.ts`.
- Modify `ops/DEPLOY.md` (one env line).

Web
- Create `web/public/icons/achievements/*.svg` (21) + `LICENSE.md`.
- Create `web/src/entities/achievement/{index.ts, api/queries.ts, api/use-achievements.ts, lib/achievement.ts, lib/achievement.test.ts, ui/achievement-medal.tsx, ui/achievement-showcase.tsx}`.
- Create `web/src/widgets/achievements/{index.ts, model/use-seen-at.ts, ui/achievements-view.tsx, ui/achievement-section.tsx, ui/achievement-card.tsx}`.
- Create `web/src/app/[locale]/achievements/page.tsx`; modify `web/src/lib/sitemap.ts`, `web/src/types/api.ts`, `web/messages/ru.json`, `web/messages/en.json`.
- Modify `web/src/features/change-avatar/ui/avatar-picker.tsx` (name slot), `web/src/widgets/profile-settings/ui/profile-card.tsx`, `web/src/widgets/shop/ui/earn-tiles.tsx`, `web/src/app/[locale]/shop/page.tsx`, `web/src/widgets/points-chip/ui/points-popover.tsx`, `web/src/widgets/points-history/lib/entry-text.ts` (+ test).

---

### Task 1: Schema and migration

**Files:**
- Modify: `api/prisma/schema.prisma`
- Create: `api/prisma/migrations/20261218120000_achievements/migration.sql`

- [ ] **Step 1: Schema.** In `enum PointsReason` add `ACHIEVEMENT` after `REFERRAL`. In `model PointsEntry` extend the key doc comment with ` | ach:<user>:<achievement key>:<tier> (ACHIEVEMENT; note = <key>:<tier>)`. In `model User` add after `cosmetics UserCosmetic[]`:

```prisma
  /// Achievement rows are complete for this user (set by lib/achievements/backfill.ts); null = not counted yet, triggers skip them.
  achievementsAt DateTime?
  achievements   UserAchievement[]
```

and to its indexes `@@index([createdAt])` (anniversary job, «Первые 1000» rank). In `model Feedback` add `@@index([userId])` («Багхантер» recount). New model after `UserCosmetic`:

```prisma
/// Achievement progress (catalog: api/src/lib/achievements/catalog.ts). A row exists once something counted; absent = 0.
model UserAchievement {
  userId    String
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  /// Catalog key (first-stake, bullseye, …).
  key       String
  /// What the tiers compare with. Never goes down. Streak keys (regular, sniper): the best run.
  progress  Int       @default(0)
  /// Streak keys: the current run (a miss / a skipped day resets it). 0 for the others.
  current   Int       @default(0)
  /// Highest tier reached, 0 = none. Each tier is paid once: PointsEntry key ach:<userId>:<key>:<tier>.
  tier      Int       @default(0)
  /// When `tier` last went up (the page marks the ones newer than the previous visit).
  tierAt    DateTime?
  updatedAt DateTime  @updatedAt

  @@id([userId, key])
}
```

- [ ] **Step 2: Migration SQL** — write `api/prisma/migrations/20261218120000_achievements/migration.sql` by hand (the repo picks future timestamps by hand):

```sql
-- AlterEnum
ALTER TYPE "PointsReason" ADD VALUE 'ACHIEVEMENT';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "achievementsAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "UserAchievement" (
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "current" INTEGER NOT NULL DEFAULT 0,
    "tier" INTEGER NOT NULL DEFAULT 0,
    "tierAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserAchievement_pkey" PRIMARY KEY ("userId","key")
);

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE INDEX "Feedback_userId_idx" ON "Feedback"("userId");

-- AddForeignKey
ALTER TABLE "UserAchievement" ADD CONSTRAINT "UserAchievement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

- [ ] **Step 3: Check it matches Prisma** — `cd $WT && docker compose -f docker-compose.dev.yml up -d && cd api && npx prisma migrate deploy && npx prisma migrate dev --create-only --name check` (the CLI reads `api/.env` itself — don't open it). It must report «Already in sync, no schema change or pending migration was found». If it creates a `*_check` folder instead, compare its SQL with the file above, fix the file, delete the `check` folder, repeat. Then `npx prisma generate`.

- [ ] **Step 4: Types** — `npx tsc --noEmit` → PASS (nothing uses the new fields yet).

- [ ] **Step 5: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/20261218120000_achievements/migration.sql
git commit -m "api: схема ачивок — UserAchievement, User.achievementsAt, PointsReason ACHIEVEMENT"
```

---

### Task 2: Catalog

**Files:**
- Create: `api/src/lib/achievements/catalog.ts`
- Test: `api/src/lib/achievements/catalog.test.ts`

- [ ] **Step 1: Write the failing test** — `catalog.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { ACHIEVEMENTS, GOAT_KEYS, SECTIONS, TOTAL_POINTS, achievementByKey, maxTier } from "./catalog";

describe("achievements catalog", () => {
  it("has the 21 achievements of part 5a, design numbering", () => {
    expect(ACHIEVEMENTS).toHaveLength(21);
    expect(ACHIEVEMENTS.map((a) => a.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 17, 18, 19, 20, 21, 22, 26, 27, 28]);
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(21);
  });
  it("keeps the design's thresholds and points", () => {
    const tiers = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a.tiers.map((t) => [t.threshold, t.points])]));
    expect(tiers).toEqual({
      "first-stake": [[1, 20]], bullseye: [[10, 40], [50, 100], [200, 300]], sniper: [[3, 40], [5, 120], [10, 400]],
      "against-crowd": [[1, 80]], "big-stake": [[1, 60]], "whole-festival": [[1, 100]],
      "month-champion": [[1, 40], [2, 100], [3, 300]], "whole-season": [[5, 120]],
      regular: [[7, 20], [30, 80], [100, 300]], "early-bird": [[5, 30]], anniversary: [[1, 200]], "quiz-master": [[1, 20]],
      "first-word": [[1, 10]], soul: [[10, 20], [100, 80], [1000, 240]], recruiter: [[1, 40], [5, 160], [20, 500]],
      fan: [[10, 20]], insider: [[3, 30]], bughunter: [[1, 60], [5, 200]], "first-1000": [[1, 60]], "run-good": [[1, 200]], goat: [[1, 600]],
    });
    expect(TOTAL_POINTS).toBe(4690);
  });
  it("orders sections as the design and keeps catalog order inside them", () => {
    expect(SECTIONS).toEqual(["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SPECIAL"]);
    const order = ACHIEVEMENTS.map((a) => SECTIONS.indexOf(a.section));
    expect(order).toEqual([...order].sort((x, y) => x - y));
  });
  it("tiers rise; labels only on month-champion; one secret", () => {
    for (const a of ACHIEVEMENTS) {
      expect(a.tiers.map((t) => t.threshold)).toEqual([...a.tiers.map((t) => t.threshold)].sort((x, y) => x - y));
    }
    expect(ACHIEVEMENTS.filter((a) => a.tiers.some((t) => t.label)).map((a) => a.key)).toEqual(["month-champion"]);
    expect(ACHIEVEMENTS.filter((a) => a.secret).map((a) => a.key)).toEqual(["run-good"]);
    expect(ACHIEVEMENTS.filter((a) => a.rarity === "special").map((a) => a.number)).toEqual([7, 26, 27, 28]);
  });
  it("GOAT needs every prediction achievement and «Ран гуд»", () => {
    expect(GOAT_KEYS).toEqual(["first-stake", "bullseye", "sniper", "against-crowd", "big-stake", "whole-festival", "month-champion", "whole-season", "run-good"]);
  });
  it("looks up by key", () => {
    expect(achievementByKey("soul")?.number).toBe(18);
    expect(achievementByKey("night-session")).toBeUndefined(); // part 5b: not in the catalog
    expect(maxTier(achievementByKey("bughunter")!)).toBe(2);
  });
});
```

- [ ] **Step 2: Run it** — `cd $WT/api && npx vitest run src/lib/achievements/catalog.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement** — `catalog.ts`:

```ts
// api/src/lib/achievements/catalog.ts — every achievement (part 5a: 21 of the design's 28). Code, not a table.
// Design: Doop «§ 8 Очки» dcNNcTIh2C; `number` = the card's number there. Part 5b (11, 14–16, 23–25) adds entries
// here plus one trigger call each — nothing else changes.

export type AchievementSection = "PREDICTIONS" | "REGULARITY" | "LEARNING" | "COMMUNITY" | "SPECIAL";
export type AchievementRarity = "standard" | "special";

export interface AchievementTier {
  /** progress needed */
  threshold: number;
  /** points credited once when this tier is reached */
  points: number;
  /** shown instead of the threshold (month-champion: «топ-100») */
  label?: string;
  labelEn?: string;
}

export interface Achievement {
  key: string;
  number: number;
  section: AchievementSection;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  /** ascending thresholds */
  tiers: readonly AchievementTier[];
  /** fluent-emoji icon name: web/public/icons/achievements/<icon>.svg */
  icon: string;
  /** special = the special ring once earned (design `.m.u`) */
  rarity: AchievementRarity;
  /** title and description hidden until earned */
  secret?: boolean;
  /** counts for GOAT (all of them at max tier) */
  goat?: boolean;
}

export const SECTIONS: readonly AchievementSection[] = ["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SPECIAL"];

const t = (threshold: number, points: number): AchievementTier => ({ threshold, points });

export const ACHIEVEMENTS: readonly Achievement[] = [
  // Прогнозы
  { key: "first-stake", number: 1, section: "PREDICTIONS", title: "Первый прогноз", titleEn: "First prediction",
    description: "Сделай первую ставку на любой рынок", descriptionEn: "Place your first stake on any market",
    tiers: [t(1, 20)], icon: "crossed-fingers", rarity: "standard", goat: true },
  { key: "bullseye", number: 2, section: "PREDICTIONS", title: "В точку", titleEn: "Bullseye",
    description: "Угадай исходы", descriptionEn: "Call outcomes right",
    tiers: [t(10, 40), t(50, 100), t(200, 300)], icon: "bullseye", rarity: "standard", goat: true },
  { key: "sniper", number: 3, section: "PREDICTIONS", title: "Снайпер", titleEn: "Sniper",
    description: "Угадай подряд, без промахов", descriptionEn: "Call it right several times in a row",
    tiers: [t(3, 40), t(5, 120), t(10, 400)], icon: "fire", rarity: "standard", goat: true },
  { key: "against-crowd", number: 4, section: "PREDICTIONS", title: "Против толпы", titleEn: "Against the crowd",
    description: "Угадай исход, на который поставили меньше 20% пула", descriptionEn: "Win on an outcome that had under 20% of the pool",
    tiers: [t(1, 80)], icon: "face-with-monocle", rarity: "standard", goat: true },
  { key: "big-stake", number: 5, section: "PREDICTIONS", title: "Крупная ставка", titleEn: "High roller",
    description: "Поставь 500+ очков на один рынок — и выиграй", descriptionEn: "Stake 500+ points on one market — and win",
    tiers: [t(1, 60)], icon: "money-mouth-face", rarity: "standard", goat: true },
  { key: "whole-festival", number: 6, section: "PREDICTIONS", title: "Весь фестиваль", titleEn: "Whole festival",
    description: "Сделай прогнозы на все рынки одной серии", descriptionEn: "Predict every market of one series",
    tiers: [t(1, 100)], icon: "game-die", rarity: "standard", goat: true },
  { key: "month-champion", number: 7, section: "PREDICTIONS", title: "Чемпион месяца", titleEn: "Champion of the month",
    description: "Место в рейтинге прогнозов за месяц", descriptionEn: "A place in the monthly predictions ranking",
    tiers: [
      { threshold: 1, points: 40, label: "топ-100", labelEn: "top 100" },
      { threshold: 2, points: 100, label: "топ-10", labelEn: "top 10" },
      { threshold: 3, points: 300, label: "№1", labelEn: "#1" },
    ],
    icon: "1st-place-medal", rarity: "special", goat: true },
  { key: "whole-season", number: 8, section: "PREDICTIONS", title: "Весь сезон", titleEn: "Whole season",
    description: "Сделай прогнозы на 5 разных серий за сезон (календарный год)", descriptionEn: "Predict 5 different series in one season (calendar year)",
    tiers: [t(5, 120)], icon: "calendar", rarity: "standard", goat: true },
  // Регулярность
  { key: "regular", number: 9, section: "REGULARITY", title: "Регуляр", titleEn: "Regular",
    description: "Забирай бонус дня несколько дней подряд", descriptionEn: "Claim the daily bonus several days in a row",
    tiers: [t(7, 20), t(30, 80), t(100, 300)], icon: "alarm-clock", rarity: "standard" },
  { key: "early-bird", number: 10, section: "REGULARITY", title: "Ранняя пташка", titleEn: "Early bird",
    description: "Забери бонус дня до 8:00 по МСК пять раз", descriptionEn: "Claim the daily bonus before 8:00 Moscow time five times",
    tiers: [t(5, 30)], icon: "rooster", rarity: "standard" },
  { key: "anniversary", number: 12, section: "REGULARITY", title: "Год с нами", titleEn: "A year with us",
    description: "Год со дня регистрации", descriptionEn: "One year since you signed up",
    tiers: [t(1, 200)], icon: "party-popper", rarity: "standard" },
  // Обучение
  { key: "quiz-master", number: 13, section: "LEARNING", title: "Знаток", titleEn: "Expert",
    description: "Пройди квиз «Кто выиграл?» без ошибок", descriptionEn: "Finish the «Who won?» quiz with no mistakes",
    tiers: [t(1, 20)], icon: "brain", rarity: "standard" },
  // Сообщество
  { key: "first-word", number: 17, section: "COMMUNITY", title: "Первое слово", titleEn: "First word",
    description: "Оставь первый комментарий", descriptionEn: "Post your first comment",
    tiers: [t(1, 10)], icon: "speech-balloon", rarity: "standard" },
  { key: "soul", number: 18, section: "COMMUNITY", title: "Душа компании", titleEn: "Life of the party",
    description: "Собери лайки на свои комментарии от разных людей", descriptionEn: "Collect likes on your comments from different people",
    tiers: [t(10, 20), t(100, 80), t(1000, 240)], icon: "red-heart", rarity: "standard" },
  { key: "recruiter", number: 19, section: "COMMUNITY", title: "Рекрутер", titleEn: "Recruiter",
    description: "Пригласи друзей по ссылке (друг заходил 3 дня)", descriptionEn: "Invite friends with your link (the friend came back on 3 days)",
    tiers: [t(1, 40), t(5, 160), t(20, 500)], icon: "handshake", rarity: "standard" },
  { key: "fan", number: 20, section: "COMMUNITY", title: "Фанат", titleEn: "Fan",
    description: "Подпишись на 10 игроков", descriptionEn: "Follow 10 players",
    tiers: [t(10, 20)], icon: "star-struck", rarity: "standard" },
  { key: "insider", number: 21, section: "COMMUNITY", title: "Свой человек", titleEn: "Insider",
    description: "Заполни профиль: аватар, ник, привяжи Telegram", descriptionEn: "Complete your profile: avatar, nickname, linked Telegram",
    tiers: [t(3, 30)], icon: "smiling-face-with-sunglasses", rarity: "standard" },
  { key: "bughunter", number: 22, section: "COMMUNITY", title: "Багхантер", titleEn: "Bug hunter",
    description: "Сообщи о проблеме, которую мы потом исправили", descriptionEn: "Report a problem that we then fixed",
    tiers: [t(1, 60), t(5, 200)], icon: "bug", rarity: "standard" },
  // Особые
  { key: "first-1000", number: 26, section: "SPECIAL", title: "Первые 1000", titleEn: "First 1000",
    description: "Зарегистрировался среди первой тысячи. Потом не получить", descriptionEn: "Signed up among the first thousand. Can't be earned later",
    tiers: [t(1, 60)], icon: "sparkles", rarity: "special" },
  { key: "run-good", number: 27, section: "SPECIAL", title: "Ран гуд", titleEn: "Run good",
    description: "Выиграй прогноз, на который поставили меньше 5% пула", descriptionEn: "Win on an outcome that had under 5% of the pool",
    tiers: [t(1, 200)], icon: "four-leaf-clover", rarity: "special", secret: true, goat: true },
  { key: "goat", number: 28, section: "SPECIAL", title: "GOAT", titleEn: "GOAT",
    description: "Собери все золотые ачивки прогнозов", descriptionEn: "Collect every gold prediction achievement",
    tiers: [t(1, 600)], icon: "goat", rarity: "special" },
];

const BY_KEY = new Map(ACHIEVEMENTS.map((a) => [a.key, a]));
export const achievementByKey = (key: string): Achievement | undefined => BY_KEY.get(key);
export const maxTier = (a: Pick<Achievement, "tiers">): number => a.tiers.length;
export const GOAT_KEYS: readonly string[] = ACHIEVEMENTS.filter((a) => a.goat).map((a) => a.key);
export const TOTAL_POINTS = ACHIEVEMENTS.reduce((s, a) => s + a.tiers.reduce((n, x) => n + x.points, 0), 0);
```

- [ ] **Step 4: Run** — `npx vitest run src/lib/achievements/catalog.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements/catalog.ts api/src/lib/achievements/catalog.test.ts
git commit -m "api: каталог ачивок — 21 задание части 5a"
```

---

### Task 3: Pure rules — rows, triggers, medals

**Files:**
- Create: `api/src/lib/achievements/rows.ts`, `evaluate.ts`, `medal.ts`
- Test: `api/src/lib/achievements/rows.test.ts`, `evaluate.test.ts`, `medal.test.ts`

- [ ] **Step 1: Write the failing tests.**

`rows.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { EMPTY_ROW, nextRow, tierFor } from "./rows";

const three = { tiers: [{ threshold: 10, points: 40 }, { threshold: 50, points: 100 }, { threshold: 200, points: 300 }] };

describe("tierFor", () => {
  it("counts the thresholds reached", () => {
    expect([0, 9, 10, 49, 50, 200, 999].map((p) => tierFor(three, p))).toEqual([0, 0, 1, 1, 2, 3, 3]);
  });
});

describe("nextRow", () => {
  it("add increments and reports the new tier", () => {
    expect(nextRow(three, { progress: 9, current: 0, tier: 0 }, { key: "x", add: 1 })).toEqual({ row: { progress: 10, current: 0, tier: 1 }, newTiers: [1] });
  });
  it("set never lowers progress", () => {
    expect(nextRow(three, { progress: 60, current: 0, tier: 2 }, { key: "x", set: 12 }).row.progress).toBe(60);
  });
  it("a jump reports every tier passed", () => {
    expect(nextRow(three, EMPTY_ROW, { key: "x", set: 250 }).newTiers).toEqual([1, 2, 3]);
  });
  it("current is replaced, progress and tier kept", () => {
    expect(nextRow(three, { progress: 4, current: 4, tier: 0 }, { key: "x", current: 0 })).toEqual({ row: { progress: 4, current: 0, tier: 0 }, newTiers: [] });
  });
  it("a tier already held is never reported again", () => {
    expect(nextRow(three, { progress: 10, current: 0, tier: 1 }, { key: "x", set: 10 }).newTiers).toEqual([]);
  });
});
```

`evaluate.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import {
  anniversaryReached, anniversaryWindows, championLevel, checkinUpdates, insiderSteps, marketResult, monthsToRun,
  mskHour, seasonStart, settleUpdates, wholeFestivalDone, winnerShare,
} from "./evaluate";

describe("marketResult", () => {
  it("win only when every stake is on the winner; a hedge is a loss; a refund doesn't count", () => {
    expect(marketResult([{ outcomeId: "a", amount: 10 }, { outcomeId: "a", amount: 5 }], "a", false)).toBe("WIN");
    expect(marketResult([{ outcomeId: "a", amount: 10 }, { outcomeId: "b", amount: 5 }], "a", false)).toBe("LOSS");
    expect(marketResult([{ outcomeId: "b", amount: 10 }], "a", false)).toBe("LOSS");
    expect(marketResult([{ outcomeId: "a", amount: 10 }], "a", true)).toBeNull();
    expect(marketResult([{ outcomeId: "a", amount: 10 }], null, false)).toBeNull();
  });
});

describe("winnerShare", () => {
  it("is the winner's part of the whole pool", () => {
    expect(winnerShare([{ outcomeId: "a", amount: 10 }, { outcomeId: "b", amount: 190 }], "a")).toBe(0.05);
    expect(winnerShare([], "a")).toBe(0);
  });
});

describe("settleUpdates", () => {
  it("a win counts, extends the run and checks the specials", () => {
    expect(settleUpdates({ result: "WIN", staked: 500, share: 0.04 }, 2)).toEqual([
      { key: "bullseye", add: 1 }, { key: "sniper", set: 3, current: 3 },
      { key: "big-stake", set: 1 }, { key: "against-crowd", set: 1 }, { key: "run-good", set: 1 },
    ]);
    expect(settleUpdates({ result: "WIN", staked: 499, share: 0.2 }, 0)).toEqual([{ key: "bullseye", add: 1 }, { key: "sniper", set: 1, current: 1 }]);
  });
  it("a loss only resets the run", () => {
    expect(settleUpdates({ result: "LOSS", staked: 900, share: 0.01 }, 7)).toEqual([{ key: "sniper", current: 0 }]);
  });
});

describe("check-in", () => {
  it("extends the run after yesterday, restarts otherwise; counts mornings before 08:00 MSK", () => {
    expect(checkinUpdates({ yesterdayDone: true, regularCurrent: 6, at: new Date("2026-12-13T04:59:00Z") })).toEqual([
      { key: "regular", set: 7, current: 7 }, { key: "early-bird", add: 1 },
    ]);
    expect(checkinUpdates({ yesterdayDone: false, regularCurrent: 6, at: new Date("2026-12-13T05:00:00Z") })).toEqual([{ key: "regular", set: 1, current: 1 }]);
  });
  it("mskHour is UTC+3", () => {
    expect(mskHour(new Date("2026-12-13T21:30:00Z"))).toBe(0);
  });
});

describe("season, festival, champion, insider", () => {
  it("season starts on Jan 1 00:00 Moscow", () => {
    expect(seasonStart(new Date("2026-12-31T22:00:00Z")).toISOString()).toBe("2026-12-31T21:00:00.000Z");
    expect(seasonStart(new Date("2026-06-01T00:00:00Z")).toISOString()).toBe("2025-12-31T21:00:00.000Z");
  });
  it("a festival counts with two or more markets, all staked", () => {
    expect(wholeFestivalDone(1, 1)).toBe(false);
    expect(wholeFestivalDone(2, 3)).toBe(false);
    expect(wholeFestivalDone(3, 3)).toBe(true);
  });
  it("champion levels", () => {
    expect([1, 2, 10, 11, 100, 101].map(championLevel)).toEqual([3, 2, 2, 1, 1, 0]);
  });
  it("insider steps", () => {
    expect(insiderSteps({ avatarUrl: "x", nickname: null, telegramId: "1" })).toBe(2);
  });
});

describe("anniversary", () => {
  it("is reached a calendar year after sign-up", () => {
    expect(anniversaryReached(new Date("2025-12-13T10:00:00Z"), new Date("2026-12-13T09:59:00Z"))).toBe(false);
    expect(anniversaryReached(new Date("2025-12-13T10:00:00Z"), new Date("2026-12-13T10:00:00Z"))).toBe(true);
  });
  it("windows cover the day before and the day, for every past year since the first user", () => {
    const now = new Date("2028-12-13T21:10:00Z"); // 00:10 MSK on Dec 14
    const w = anniversaryWindows(now, new Date("2026-03-01T00:00:00Z"));
    expect(w.map((x) => [x.from.toISOString(), x.to.toISOString()])).toEqual([
      ["2027-12-12T21:00:00.000Z", "2027-12-14T21:00:00.000Z"],
      ["2026-12-12T21:00:00.000Z", "2026-12-14T21:00:00.000Z"],
    ]);
    expect(anniversaryWindows(now, new Date("2028-01-01T00:00:00Z"))).toEqual([]);
  });
});

describe("monthsToRun", () => {
  it("every finished MSK month after the last processed one", () => {
    const now = new Date("2027-02-01T00:30:00Z"); // Feb 1, 03:30 MSK
    expect(monthsToRun(null, "2026-11", now)).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(monthsToRun("2026-12", "2026-11", now)).toEqual(["2027-01"]);
    expect(monthsToRun("2027-01", "2026-11", now)).toEqual([]);
  });
});
```

`medal.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { achievementByKey } from "./catalog";
import { earnedIn, medalOf, pickShowcase } from "./medal";

const a = (k: string) => achievementByKey(k)!;

describe("medalOf", () => {
  it("locked, bronze, silver, gold, special", () => {
    expect(medalOf(a("bullseye"), 0)).toBe("locked");
    expect([1, 2, 3].map((t) => medalOf(a("bullseye"), t))).toEqual(["bronze", "silver", "gold"]);
    expect([1, 2].map((t) => medalOf(a("bughunter"), t))).toEqual(["silver", "gold"]);
    expect(medalOf(a("first-word"), 1)).toBe("gold");
    expect(medalOf(a("first-1000"), 1)).toBe("special");
  });
});

describe("pickShowcase", () => {
  it("special first, then gold, then by points earned, then number; at most 3", () => {
    expect(earnedIn(a("sniper"), 2)).toBe(160);
    expect(pickShowcase([
      { key: "first-word", tier: 1 }, { key: "bullseye", tier: 2 }, { key: "regular", tier: 3 },
      { key: "first-1000", tier: 1 }, { key: "fan", tier: 0 }, { key: "night-session", tier: 1 },
    ])).toEqual(["first-1000", "regular", "first-word"]);
  });
});
```

- [ ] **Step 2: Run them** — `npx vitest run src/lib/achievements/rows.test.ts src/lib/achievements/evaluate.test.ts src/lib/achievements/medal.test.ts` → FAIL (modules not found).

- [ ] **Step 3: Implement.**

`rows.ts`:

```ts
// api/src/lib/achievements/rows.ts — what one update does to one progress row (pure).
import type { Achievement } from "./catalog";

export type Row = { progress: number; current: number; tier: number };
export const EMPTY_ROW: Row = { progress: 0, current: 0, tier: 0 };

/**
 * set: a recomputed value — progress becomes max(old, set), so earned progress never goes down.
 * add: +n to the counter. current: the new running streak (regular, sniper).
 */
export type Update = { key: string; set?: number; add?: number; current?: number };

export const tierFor = (a: Pick<Achievement, "tiers">, progress: number): number =>
  a.tiers.filter((t) => progress >= t.threshold).length;

export function nextRow(a: Pick<Achievement, "tiers">, before: Row, u: Update): { row: Row; newTiers: number[] } {
  let progress = before.progress + (u.add ?? 0);
  if (u.set !== undefined) progress = Math.max(progress, u.set);
  const tier = Math.max(before.tier, tierFor(a, progress));
  const newTiers: number[] = [];
  for (let n = before.tier + 1; n <= tier; n++) newTiers.push(n);
  return { row: { progress, current: u.current ?? before.current, tier }, newTiers };
}

export const sameRow = (x: Row, y: Row) => x.progress === y.progress && x.current === y.current && x.tier === y.tier;
```

`evaluate.ts`:

```ts
// api/src/lib/achievements/evaluate.ts — the rule of each trigger (pure). Moscow time = UTC+3, no DST (as lib/shop/month.ts).
import { prizeMonth } from "../shop/month";
import type { Update } from "./rows";

const MSK_MS = 3 * 3600_000;
const DAY_MS = 86_400_000;
export const BIG_STAKE = 500;
export const CROWD_SHARE = 0.2;
export const LUCKY_SHARE = 0.05;
export const EARLY_HOUR = 8;
export const RECRUIT_DAYS = 3;
export const FIRST_USERS = 1000;

export type MarketResult = "WIN" | "LOSS";
export type Line = { outcomeId: string; amount: number };

/** null = the market doesn't count (void or refund). A hedge (also on another outcome) is a LOSS. */
export function marketResult(lines: Line[], winnerId: string | null, refund: boolean): MarketResult | null {
  if (refund || winnerId === null || lines.length === 0) return null;
  return lines.every((l) => l.outcomeId === winnerId) ? "WIN" : "LOSS";
}

/** The winning outcome's part of the market's whole pool (0..1). */
export function winnerShare(stakes: Line[], winnerId: string): number {
  const total = stakes.reduce((n, s) => n + s.amount, 0);
  const won = stakes.filter((s) => s.outcomeId === winnerId).reduce((n, s) => n + s.amount, 0);
  return total > 0 ? won / total : 0;
}

/** Updates for one user in one settled market. `sniperCurrent` = their running streak before it. */
export function settleUpdates(f: { result: MarketResult; staked: number; share: number }, sniperCurrent: number): Update[] {
  if (f.result === "LOSS") return [{ key: "sniper", current: 0 }];
  const run = sniperCurrent + 1;
  const ups: Update[] = [{ key: "bullseye", add: 1 }, { key: "sniper", set: run, current: run }];
  if (f.staked >= BIG_STAKE) ups.push({ key: "big-stake", set: 1 });
  if (f.share < CROWD_SHARE) ups.push({ key: "against-crowd", set: 1 });
  if (f.share < LUCKY_SHARE) ups.push({ key: "run-good", set: 1 });
  return ups;
}

export const mskHour = (d: Date): number => new Date(d.getTime() + MSK_MS).getUTCHours();
export const mskYear = (d: Date): number => new Date(d.getTime() + MSK_MS).getUTCFullYear();
/** Season = calendar year in Moscow; its first instant. */
export const seasonStart = (now: Date): Date => new Date(Date.UTC(mskYear(now), 0, 1) - MSK_MS);

/** A granted check-in. `yesterdayDone`: the previous bonus day's entry exists. */
export function checkinUpdates(o: { yesterdayDone: boolean; regularCurrent: number; at: Date }): Update[] {
  const run = o.yesterdayDone ? o.regularCurrent + 1 : 1;
  const ups: Update[] = [{ key: "regular", set: run, current: run }];
  if (mskHour(o.at) < EARLY_HOUR) ups.push({ key: "early-bird", add: 1 });
  return ups;
}

export const wholeFestivalDone = (staked: number, total: number): boolean => total >= 2 && staked >= total;

/** Monthly ranking place → level: #1 = 3, top 10 = 2, top 100 = 1. */
export const championLevel = (rank: number): number => (rank === 1 ? 3 : rank <= 10 ? 2 : rank <= 100 ? 1 : 0);

export const insiderSteps = (u: { avatarUrl: string | null; nickname: string | null; telegramId: string | null }): number =>
  [u.avatarUrl, u.nickname, u.telegramId].filter(Boolean).length;

export function anniversaryReached(createdAt: Date, now: Date): boolean {
  const d = new Date(createdAt);
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.getTime() <= now.getTime();
}

/**
 * Sign-up ranges whose anniversary may be today: for each past year k, [this MSK day − k years − 1 day, + 2 days).
 * The extra day catches a missed run and 29 February; the award is idempotent, and anniversaryReached() is exact.
 */
export function anniversaryWindows(now: Date, firstUser: Date): { from: Date; to: Date }[] {
  const msk = new Date(now.getTime() + MSK_MS);
  const out: { from: Date; to: Date }[] = [];
  for (let k = 1; ; k++) {
    const day = Date.UTC(msk.getUTCFullYear() - k, msk.getUTCMonth(), msk.getUTCDate()) - MSK_MS;
    if (day + DAY_MS <= firstUser.getTime()) break;
    out.push({ from: new Date(day - DAY_MS), to: new Date(day + DAY_MS) });
  }
  return out;
}

export const monthStartUtc = (month: string): Date => new Date(Date.parse(`${month}-01T00:00:00Z`) - MSK_MS);
export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** Finished MSK months to rank: after `lastDone` (or from `firstMonth`) up to, not including, the current one. */
export function monthsToRun(lastDone: string | null, firstMonth: string, now: Date): string[] {
  const current = prizeMonth(now);
  const out: string[] = [];
  for (let m = lastDone ? nextMonth(lastDone) : firstMonth; m < current; m = nextMonth(m)) out.push(m);
  return out;
}
```

`medal.ts`:

```ts
// api/src/lib/achievements/medal.ts — the ring of an achievement at a tier, and the 3 for the /me showcase.
import { achievementByKey, maxTier, type Achievement } from "./catalog";

export type Medal = "locked" | "bronze" | "silver" | "gold" | "special";

export function medalOf(a: Achievement, tier: number): Medal {
  if (tier <= 0) return "locked";
  if (a.rarity === "special") return "special";
  const left = maxTier(a) - tier;
  return left <= 0 ? "gold" : left === 1 ? "silver" : "bronze";
}

/** Points credited for tiers 1..tier. */
export const earnedIn = (a: Achievement, tier: number): number => a.tiers.slice(0, tier).reduce((s, x) => s + x.points, 0);

const RANK: Record<Medal, number> = { special: 4, gold: 3, silver: 2, bronze: 1, locked: 0 };

/** Earned achievements: by medal, then points earned in it, then display number. Unknown keys are skipped. */
export function pickShowcase(rows: { key: string; tier: number }[], n = 3): string[] {
  return rows
    .flatMap((r) => {
      const a = achievementByKey(r.key);
      return a && r.tier > 0 ? [{ a, medal: medalOf(a, r.tier), pts: earnedIn(a, r.tier) }] : [];
    })
    .sort((x, y) => RANK[y.medal] - RANK[x.medal] || y.pts - x.pts || x.a.number - y.a.number)
    .slice(0, n)
    .map((x) => x.a.key);
}
```

- [ ] **Step 4: Run** — same command → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements/rows.ts api/src/lib/achievements/rows.test.ts api/src/lib/achievements/evaluate.ts api/src/lib/achievements/evaluate.test.ts api/src/lib/achievements/medal.ts api/src/lib/achievements/medal.test.ts
git commit -m "api: правила ачивок — уровни, триггеры, медали и витрина (чистые функции)"
```

---

### Task 4: Pure backfill rules from history

**Files:**
- Create: `api/src/lib/achievements/history.ts`
- Test: `api/src/lib/achievements/history.test.ts`

- [ ] **Step 1: Write the failing test** — `history.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { checkinHistoryUpdates, predictionUpdates, type PastStake, type Pools } from "./history";

const m = (status: PastStake["market"]["status"], winnerId: string | null, resolvedAt: string | null, festivalId: string | null = null) =>
  ({ status, winnerId, resolvedAt: resolvedAt ? new Date(resolvedAt) : null, festivalId });
const st = (marketId: string, outcomeId: string, amount: number, market: PastStake["market"], createdAt = "2026-12-01T10:00:00Z"): PastStake =>
  ({ marketId, outcomeId, amount, createdAt: new Date(createdAt), market });
const pools = (rows: [string, string, number][]): Pools => {
  const p: Pools = new Map();
  for (const [mk, o, n] of rows) p.set(mk, new Map([...(p.get(mk) ?? []), [o, n]]));
  return p;
};
const get = (ups: ReturnType<typeof predictionUpdates>, key: string) => ups.find((u) => u.key === key);

describe("predictionUpdates", () => {
  it("nothing without stakes", () => {
    expect(predictionUpdates([], new Map(), new Map())).toEqual([]);
  });
  it("wins, the best run in settlement order, specials; refunds and hedges handled", () => {
    const stakes = [
      st("m1", "a", 600, m("RESOLVED", "a", "2026-12-02T00:00:00Z")),         // win, big, share 600/700
      st("m2", "a", 10, m("RESOLVED", "a", "2026-12-03T00:00:00Z")),          // win, share 10/300 < 5%
      st("m3", "a", 10, m("RESOLVED", "b", "2026-12-04T00:00:00Z")),          // refund: nobody on b → skipped
      st("m4", "a", 10, m("RESOLVED", "a", "2026-12-05T00:00:00Z")),          // hedge → loss
      st("m4", "b", 10, m("RESOLVED", "a", "2026-12-05T00:00:00Z")),
      st("m5", "a", 10, m("RESOLVED", "a", "2026-12-06T00:00:00Z")),          // win, run 1 again
      st("m6", "a", 10, m("VOID", null, "2026-12-07T00:00:00Z")),             // void → skipped
    ];
    const p = pools([["m1", "a", 600], ["m1", "b", 100], ["m2", "a", 10], ["m2", "b", 290], ["m3", "a", 10],
      ["m4", "a", 10], ["m4", "b", 10], ["m5", "a", 10], ["m5", "b", 10], ["m6", "a", 10]]);
    const ups = predictionUpdates(stakes, p, new Map());
    expect(get(ups, "first-stake")).toEqual({ key: "first-stake", set: 1 });
    expect(get(ups, "bullseye")).toEqual({ key: "bullseye", set: 3 });
    expect(get(ups, "sniper")).toEqual({ key: "sniper", set: 2, current: 1 });
    expect(get(ups, "big-stake")).toEqual({ key: "big-stake", set: 1 });
    expect(get(ups, "against-crowd")).toEqual({ key: "against-crowd", set: 1 });
    expect(get(ups, "run-good")).toEqual({ key: "run-good", set: 1 });
  });
  it("whole festival needs every counted market of a festival with 2+; season = MSK calendar year", () => {
    const f = (id: string, fest: string, at: string) => st(id, "a", 10, m("OPEN", null, null, fest), at);
    const stakes = [
      f("m1", "F1", "2026-03-01T00:00:00Z"), f("m2", "F1", "2026-03-02T00:00:00Z"),
      f("m3", "F2", "2026-04-01T00:00:00Z"), f("m4", "F3", "2026-05-01T00:00:00Z"),
      f("m5", "F4", "2026-06-01T00:00:00Z"), f("m6", "F5", "2026-12-31T21:30:00Z"), // 00:30 MSK Jan 1 2027
    ];
    const ups = predictionUpdates(stakes, new Map(), new Map([["F1", 2], ["F2", 3], ["F3", 1]]));
    expect(get(ups, "whole-festival")).toEqual({ key: "whole-festival", set: 1 });
    expect(get(ups, "whole-season")).toEqual({ key: "whole-season", set: 4 });
  });
});

describe("checkinHistoryUpdates", () => {
  it("best run, current run and mornings", () => {
    const e = (day: string, at: string) => ({ key: `checkin:u1:${day}`, createdAt: new Date(at) });
    expect(checkinHistoryUpdates([
      e("2026-12-01", "2026-12-01T04:00:00Z"), e("2026-12-02", "2026-12-02T10:00:00Z"), e("2026-12-03", "2026-12-03T03:00:00Z"),
      e("2026-12-05", "2026-12-05T12:00:00Z"), e("2026-12-06", "2026-12-06T12:00:00Z"),
    ])).toEqual([{ key: "regular", set: 3, current: 2 }, { key: "early-bird", set: 2 }]);
    expect(checkinHistoryUpdates([])).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/achievements/history.test.ts` → FAIL.

- [ ] **Step 3: Implement** — `history.ts`:

```ts
// api/src/lib/achievements/history.ts — backfill: progress from a user's past stakes and check-ins (pure; queries in backfill.ts).
import type { MarketStatus } from "../../generated/prisma/client";
import { BIG_STAKE, CROWD_SHARE, EARLY_HOUR, LUCKY_SHARE, marketResult, mskHour, mskYear, wholeFestivalDone } from "./evaluate";
import type { Update } from "./rows";

const DAY_MS = 86_400_000;

export type PastStake = {
  marketId: string;
  outcomeId: string;
  amount: number;
  createdAt: Date;
  market: { status: MarketStatus; winnerId: string | null; resolvedAt: Date | null; festivalId: string | null };
};
/** marketId → outcomeId → MarketOutcome.pool (final once the market closed). */
export type Pools = Map<string, Map<string, number>>;

export function predictionUpdates(stakes: PastStake[], pools: Pools, festivalTotals: Map<string, number>): Update[] {
  if (stakes.length === 0) return [];
  const byMarket = new Map<string, PastStake[]>();
  for (const s of stakes) byMarket.set(s.marketId, [...(byMarket.get(s.marketId) ?? []), s]);
  const settled = [...byMarket.values()]
    .filter((l) => l[0].market.status === "RESOLVED" && l[0].market.winnerId && l[0].market.resolvedAt)
    .sort((x, y) => x[0].market.resolvedAt!.getTime() - y[0].market.resolvedAt!.getTime() || (x[0].marketId < y[0].marketId ? -1 : 1));

  let wins = 0, run = 0, best = 0, crowd = 0, lucky = 0, big = 0;
  for (const lines of settled) {
    const { winnerId } = lines[0].market;
    const pool = pools.get(lines[0].marketId) ?? new Map<string, number>();
    const total = [...pool.values()].reduce((n, x) => n + x, 0);
    const onWinner = pool.get(winnerId!) ?? 0;
    const result = marketResult(lines, winnerId, onWinner === 0); // nobody on the winner = refund
    if (result === null) continue;
    if (result === "LOSS") {
      run = 0;
      continue;
    }
    wins++;
    run++;
    best = Math.max(best, run);
    const share = onWinner / total;
    if (share < CROWD_SHARE) crowd = 1;
    if (share < LUCKY_SHARE) lucky = 1;
    if (lines.reduce((n, l) => n + l.amount, 0) >= BIG_STAKE) big = 1;
  }

  const marketsByFestival = new Map<string, Set<string>>();
  const festivalsByYear = new Map<number, Set<string>>();
  for (const s of stakes) {
    const f = s.market.festivalId;
    if (!f || s.market.status === "VOID" || s.market.status === "DRAFT") continue;
    marketsByFestival.set(f, (marketsByFestival.get(f) ?? new Set()).add(s.marketId));
    const y = mskYear(s.createdAt);
    festivalsByYear.set(y, (festivalsByYear.get(y) ?? new Set()).add(f));
  }
  const festival = [...marketsByFestival].some(([f, ms]) => wholeFestivalDone(ms.size, festivalTotals.get(f) ?? 0)) ? 1 : 0;
  const season = Math.max(0, ...[...festivalsByYear.values()].map((x) => x.size));

  return [
    { key: "first-stake", set: 1 },
    { key: "bullseye", set: wins },
    { key: "sniper", set: best, current: run },
    { key: "against-crowd", set: crowd },
    { key: "big-stake", set: big },
    { key: "run-good", set: lucky },
    { key: "whole-festival", set: festival },
    { key: "whole-season", set: season },
  ];
}

/** CHECKIN entries (key checkin:<user>:<YYYY-MM-DD>): best and current run of bonus days, mornings before 08:00 MSK. */
export function checkinHistoryUpdates(entries: { key: string; createdAt: Date }[]): Update[] {
  if (entries.length === 0) return [];
  const days = [...new Set(entries.map((e) => Date.parse(`${e.key.slice(-10)}T00:00:00Z`)))].sort((x, y) => x - y);
  let run = 0, best = 0, prev = Number.NaN;
  for (const d of days) {
    run = d - prev === DAY_MS ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const early = entries.filter((e) => mskHour(e.createdAt) < EARLY_HOUR).length;
  return [{ key: "regular", set: best, current: run }, { key: "early-bird", set: early }];
}
```

- [ ] **Step 4: Run** → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements/history.ts api/src/lib/achievements/history.test.ts
git commit -m "api: ачивки из истории — прогнозы и чекины (для ленивого подсчёта)"
```

---

### Task 5: Progress service — lock, rows, tiers, points, GOAT

**Files:**
- Create: `api/src/lib/achievements/progress.ts`
- Test: `api/src/lib/achievements/progress.test.ts`

- [ ] **Step 1: Write the failing test** — `progress.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { fakePrisma } from "../../../test/fakePrisma";
import { applyUpdates, loadRows, lockForAchievements } from "./progress";
import { GOAT_KEYS, achievementByKey } from "./catalog";
import { EMPTY_ROW, type Row } from "./rows";

type Saved = { where: unknown; create: Record<string, unknown>; update: Record<string, unknown> };

function db(rows: Record<string, Row> = {}, flags = { achievementsAt: new Date(), bannedAt: null as Date | null }) {
  const upserts: Saved[] = [];
  const inserts: unknown[][] = [];
  const tx = fakePrisma({
    $queryRaw: () => [flags],
    "userAchievement.findMany": (a: { where: { key: { in: string[] } } }) =>
      a.where.key.in.filter((k) => rows[k]).map((k) => ({ key: k, ...rows[k] })),
    "userAchievement.upsert": (a: Saved) => { upserts.push(a); return {}; },
    $executeRaw: (a: { sql: string; values: unknown[] }) => { if (a.sql.includes("INSERT")) inserts.push(a.values); return 1; },
  });
  return { tx, upserts, inserts };
}
const now = new Date("2026-12-13T10:00:00Z");

describe("lockForAchievements", () => {
  it("true only for an initialised, not banned user (or any not banned with evenUninitialised)", async () => {
    expect(await lockForAchievements(db().tx, "u1")).toBe(true);
    expect(await lockForAchievements(db({}, { achievementsAt: null as unknown as Date, bannedAt: null }).tx, "u1")).toBe(false);
    expect(await lockForAchievements(db({}, { achievementsAt: null as unknown as Date, bannedAt: null }).tx, "u1", { evenUninitialised: true })).toBe(true);
    expect(await lockForAchievements(db({}, { achievementsAt: new Date(), bannedAt: new Date() }).tx, "u1", { evenUninitialised: true })).toBe(false);
  });
});

describe("loadRows", () => {
  it("fills missing keys with an empty row", async () => {
    const rows = await loadRows(db({ soul: { progress: 3, current: 0, tier: 0 } }).tx, "u1", ["soul", "fan"]);
    expect(rows.get("soul")).toEqual({ progress: 3, current: 0, tier: 0 });
    expect(rows.get("fan")).toEqual(EMPTY_ROW);
  });
});

describe("applyUpdates", () => {
  it("credits a new tier once: ACHIEVEMENT, key ach:<user>:<key>:<tier>, no referral share", async () => {
    const { tx, upserts, inserts } = db({ bullseye: { progress: 9, current: 0, tier: 0 } });
    const reached = await applyUpdates(tx, "u1", [{ key: "bullseye", add: 1 }], now);
    expect(reached).toEqual([{ key: "bullseye", tier: 1 }]);
    expect(upserts[0].update).toMatchObject({ progress: 10, tier: 1, tierAt: now });
    expect(inserts).toHaveLength(1);
    expect(inserts[0]).toEqual(expect.arrayContaining(["u1", 40, "ACHIEVEMENT", "ach:u1:bullseye:1", "bullseye:1"]));
    expect(inserts.flat().some((v) => typeof v === "string" && v.startsWith("ref:"))).toBe(false);
  });
  it("writes nothing for an unchanged row", async () => {
    const { tx, upserts } = db({ fan: { progress: 7, current: 0, tier: 0 } });
    await applyUpdates(tx, "u1", [{ key: "fan", set: 5 }, { key: "soul", set: 0 }], now);
    expect(upserts).toEqual([]);
  });
  it("credits every tier passed by a jump", async () => {
    const { tx, inserts } = db();
    await applyUpdates(tx, "u1", [{ key: "bullseye", set: 60 }], now);
    expect(inserts.map((v) => v.find((x) => typeof x === "string" && x.startsWith("ach:")))).toEqual(["ach:u1:bullseye:1", "ach:u1:bullseye:2"]);
  });
  it("uses known rows without reading them again", async () => {
    const { tx, upserts } = db({ sniper: { progress: 9, current: 9, tier: 2 } });
    const known = new Map([["sniper", { progress: 2, current: 2, tier: 0 }]]);
    await applyUpdates(tx, "u1", [{ key: "sniper", set: 3, current: 3 }], now, known);
    expect(upserts[0].update).toMatchObject({ progress: 3, current: 3, tier: 1 });
  });
  it("awards GOAT when the last prediction achievement turns gold", async () => {
    const gold = Object.fromEntries(GOAT_KEYS.filter((k) => k !== "run-good").map((k) => {
      const max = achievementByKey(k)!.tiers.length;
      return [k, { progress: achievementByKey(k)!.tiers[max - 1].threshold, current: 0, tier: max }];
    }));
    const { tx, inserts } = db(gold);
    const reached = await applyUpdates(tx, "u1", [{ key: "run-good", set: 1 }], now);
    expect(reached).toEqual([{ key: "run-good", tier: 1 }, { key: "goat", tier: 1 }]);
    expect(inserts.some((v) => v.includes("ach:u1:goat:1") && v.includes(600))).toBe(true);
  });
  it("throws on a key that is not in the catalog", async () => {
    await expect(applyUpdates(db().tx, "u1", [{ key: "night-session", set: 1 }], now)).rejects.toThrow(/unknown achievement/);
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/achievements/progress.test.ts` → FAIL.

- [ ] **Step 3: Implement** — `progress.ts`:

```ts
// api/src/lib/achievements/progress.ts — the only writer of UserAchievement: applies updates, credits each new tier
// through the ledger (reason ACHIEVEMENT, key ach:<user>:<key>:<tier>) and awards GOAT. Call inside a transaction,
// after lockForAchievements() (or with the user's row already locked FOR UPDATE).
import { applyPoints, type Tx } from "../points/ledger";
import { GOAT_KEYS, achievementByKey, maxTier } from "./catalog";
import { EMPTY_ROW, nextRow, sameRow, type Row, type Update } from "./rows";

export type Rows = Map<string, Row>;
export type Reached = { key: string; tier: number };

/**
 * Locks the user's row and says whether achievements may change for them: not banned, and initialised
 * (`achievementsAt` set) unless `evenUninitialised` (the monthly job and the backfill).
 */
export async function lockForAchievements(tx: Tx, userId: string, o: { evenUninitialised?: boolean } = {}): Promise<boolean> {
  const r = await tx.$queryRaw<{ achievementsAt: Date | null; bannedAt: Date | null }[]>`
    SELECT "achievementsAt", "bannedAt" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
  const u = r[0];
  return !!u && u.bannedAt === null && (o.evenUninitialised === true || u.achievementsAt !== null);
}

/** Rows of `keys` (an empty row for each key without one): a key present in the map was read. */
export async function loadRows(tx: Tx, userId: string, keys: readonly string[]): Promise<Rows> {
  const found = await tx.userAchievement.findMany({
    where: { userId, key: { in: [...keys] } },
    select: { key: true, progress: true, current: true, tier: true },
  });
  const rows: Rows = new Map(keys.map((k) => [k, EMPTY_ROW]));
  for (const r of found) if (rows.has(r.key)) rows.set(r.key, { progress: r.progress, current: r.current, tier: r.tier });
  return rows;
}

/**
 * Applies updates in order. `known`: rows already read in this transaction (keys not in it are read here).
 * Returns the tiers reached. Achievement points never give the inviter a share (no creditReferrer here).
 */
export async function applyUpdates(tx: Tx, userId: string, updates: Update[], now: Date, known?: Rows): Promise<Reached[]> {
  const rows: Rows = new Map(known ?? []);
  const missing = [...new Set(updates.map((u) => u.key))].filter((k) => !rows.has(k));
  if (missing.length) for (const [k, r] of await loadRows(tx, userId, missing)) rows.set(k, r);

  const reached: Reached[] = [];
  for (const u of updates) {
    const a = achievementByKey(u.key);
    if (!a) throw new Error(`applyUpdates: unknown achievement ${u.key}`);
    const before = rows.get(u.key)!;
    const { row, newTiers } = nextRow(a, before, u);
    if (sameRow(before, row)) continue;
    const tierAt = newTiers.length ? { tierAt: now } : {};
    await tx.userAchievement.upsert({
      where: { userId_key: { userId, key: u.key } },
      create: { userId, key: u.key, progress: row.progress, current: row.current, tier: row.tier, ...tierAt },
      update: { progress: row.progress, current: row.current, tier: row.tier, ...tierAt },
    });
    rows.set(u.key, row);
    for (const tier of newTiers) {
      await applyPoints(tx, {
        userId, delta: a.tiers[tier - 1].points, reason: "ACHIEVEMENT", key: `ach:${userId}:${u.key}:${tier}`, note: `${u.key}:${tier}`,
      });
      reached.push({ key: u.key, tier });
    }
  }

  // GOAT: rows written above are newer than the DB read, so only the keys not seen yet are read
  if (reached.some((r) => GOAT_KEYS.includes(r.key))) {
    const need = [...GOAT_KEYS, "goat"].filter((k) => !rows.has(k));
    if (need.length) for (const [k, r] of await loadRows(tx, userId, need)) rows.set(k, r);
    const ready = GOAT_KEYS.every((k) => rows.get(k)!.tier >= maxTier(achievementByKey(k)!));
    if (ready && rows.get("goat")!.tier === 0) reached.push(...(await applyUpdates(tx, userId, [{ key: "goat", set: 1 }], now, rows)));
  }
  return reached;
}
```

- [ ] **Step 4: Run** — `npx vitest run src/lib/achievements && npx tsc --noEmit` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements/progress.ts api/src/lib/achievements/progress.test.ts
git commit -m "api: прогресс ачивок — уровни, очки через ledger (ACHIEVEMENT), GOAT"
```

---

### Task 6: Lazy backfill

**Files:**
- Create: `api/src/lib/achievements/counters.ts`, `api/src/lib/achievements/backfill.ts`
- Test: `api/src/lib/achievements/backfill.test.ts`

- [ ] **Step 1: Write the failing test** — `backfill.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { ensureAchievements } from "./backfill";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

const now = new Date("2026-12-13T10:00:00Z");
const me = { achievementsAt: null, bannedAt: null, createdAt: new Date("2025-12-01T10:00:00Z"), avatarUrl: "a.webp", nickname: "pokerfox", telegramId: "42" };

function db(spec: FakeSpec = {}, user: Record<string, unknown> = me) {
  const upserts: { create: { key: string; progress: number; tier: number } }[] = [];
  const awards: string[] = [];
  let marked: unknown = null;
  h.db = fakePrisma({
    "user.findUnique": { achievementsAt: user.achievementsAt },
    $queryRaw: (sql: string) =>
      sql.includes("FOR UPDATE") ? [user]
        : sql.includes("LIMIT") ? [{ n: 412 }]
          : sql.includes("CommentReaction") ? [{ n: 12 }]
            : sql.includes("referredById") ? [{ n: 1 }] : [],
    "stake.findMany": [],
    "pointsEntry.findMany": [],
    "pointsEntry.findUnique": { id: "q" },
    "comment.findFirst": { id: "c1" },
    "subscription.count": 3,
    "feedback.count": 0,
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: (typeof upserts)[number]) => { upserts.push(a); return {}; },
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      const k = a.values.find((v) => typeof v === "string" && v.startsWith("ach:"));
      if (a.sql.includes("INSERT") && typeof k === "string") awards.push(k);
      return 1;
    },
    "user.update": (a: { data: unknown }) => { marked = a.data; return { id: "u1" }; }, // projected through select { id }
    ...spec,
  });
  return { upserts, awards, marked: () => marked };
}

describe("ensureAchievements", () => {
  it("does nothing for an initialised user (one cheap read, no transaction work)", async () => {
    const r = db({ $queryRaw: () => { throw new Error("must not lock"); } }, { ...me, achievementsAt: new Date() });
    expect(await ensureAchievements("u1", now)).toBe(false);
    expect(r.upserts).toEqual([]);
  });
  it("counts everything once, credits reached tiers and marks the user", async () => {
    const r = db();
    expect(await ensureAchievements("u1", now)).toBe(true);
    const got = Object.fromEntries(r.upserts.map((u) => [u.create.key, [u.create.progress, u.create.tier]]));
    expect(got).toEqual({
      "quiz-master": [1, 1], "first-word": [1, 1], soul: [12, 1], recruiter: [1, 1], fan: [3, 0], insider: [3, 1],
      "first-1000": [1, 1], anniversary: [1, 1],
    });
    expect(r.awards).toEqual(expect.arrayContaining(["ach:u1:first-1000:1", "ach:u1:anniversary:1", "ach:u1:soul:1", "ach:u1:insider:1"]));
    expect(r.marked()).toEqual({ achievementsAt: now });
  });
  it("a banned user stays uncounted", async () => {
    const r = db({}, { ...me, bannedAt: new Date() });
    expect(await ensureAchievements("u1", now)).toBe(false);
    expect(r.upserts).toEqual([]);
    expect(r.marked()).toBeNull();
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/achievements/backfill.test.ts` → FAIL.

- [ ] **Step 3: Implement.**

`counters.ts` (the recount queries; one place for backfill and recounts):

```ts
// api/src/lib/achievements/counters.ts — counts recomputed from the DB (backfill and recount.ts share them).
import type { Tx } from "../points/ledger";
import { COMMENT_REACTIONS } from "../comments/reactions";
import { RECRUIT_DAYS, insiderSteps } from "./evaluate";

const LIKE = COMMENT_REACTIONS[0]; // ❤️

/** Distinct users with ❤️ on the author's VISIBLE comments, the author excluded (Comment(userId) + CommentReaction PK). */
export async function countSoul(tx: Tx, userId: string): Promise<number> {
  const r = await tx.$queryRaw<{ n: number }[]>`
    SELECT count(DISTINCT r."userId")::int AS "n" FROM "CommentReaction" r JOIN "Comment" c ON c."id" = r."commentId"
    WHERE c."userId" = ${userId} AND c."status" = 'VISIBLE' AND r."emoji" = ${LIKE} AND r."userId" <> ${userId}`;
  return r[0]?.n ?? 0;
}

/** Invited friends, not banned, with ≥ RECRUIT_DAYS check-in days (User(referredById) + PointsEntry(userId, createdAt)). */
export async function countRecruits(tx: Tx, userId: string): Promise<number> {
  const r = await tx.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS "n" FROM "User" f
    WHERE f."referredById" = ${userId} AND f."bannedAt" IS NULL
      AND (SELECT count(*) FROM "PointsEntry" e WHERE e."userId" = f."id" AND e."reason" = 'CHECKIN') >= ${RECRUIT_DAYS}`;
  return r[0]?.n ?? 0;
}

export const countFan = (tx: Tx, userId: string) => tx.subscription.count({ where: { userId, playerId: { not: null } } });

export const countBughunter = (tx: Tx, userId: string) =>
  tx.feedback.count({ where: { userId, kind: { in: ["BUG", "DATA"] }, status: "DONE" } });

export async function countInsider(tx: Tx, userId: string): Promise<number> {
  const u = await tx.user.findUnique({ where: { id: userId }, select: { avatarUrl: true, nickname: true, telegramId: true } });
  return u ? insiderSteps(u) : 0;
}
```

`backfill.ts`:

```ts
// api/src/lib/achievements/backfill.ts — counts all achievements of ONE user from the DB the first time they are read
// (GET /me/achievements, and in the background GET /me/points). No full-table backfill: each user is counted once.
// Triggers skip users not counted yet; this sees the same data, so nothing is lost or counted twice (both lock the user row).
import { prisma } from "../prisma";
import { ACHIEVEMENTS } from "./catalog";
import { anniversaryReached, FIRST_USERS, insiderSteps } from "./evaluate";
import { checkinHistoryUpdates, predictionUpdates, type Pools } from "./history";
import { countBughunter, countFan, countRecruits, countSoul } from "./counters";
import { applyUpdates, loadRows } from "./progress";
import type { Update } from "./rows";

const COUNTED = ["OPEN", "CLOSED", "RESOLVED"] as const;

type Locked = {
  achievementsAt: Date | null; bannedAt: Date | null; createdAt: Date;
  avatarUrl: string | null; nickname: string | null; telegramId: string | null;
};

/** true = counted now; false = already counted, unknown or banned. */
export async function ensureAchievements(userId: string, now = new Date()): Promise<boolean> {
  const pre = await prisma.user.findUnique({ where: { id: userId }, select: { achievementsAt: true } });
  if (!pre || pre.achievementsAt) return false;
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Locked[]>`
      SELECT "achievementsAt", "bannedAt", "createdAt", "avatarUrl", "nickname", "telegramId" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const u = locked[0];
    if (!u || u.achievementsAt || u.bannedAt) return false;

    const earlier = await tx.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS "n" FROM (SELECT 1 FROM "User" WHERE "createdAt" < ${u.createdAt} LIMIT ${FIRST_USERS}) t`;
    const stakes = await tx.stake.findMany({
      where: { userId },
      select: { marketId: true, outcomeId: true, amount: true, createdAt: true, market: { select: { status: true, winnerId: true, resolvedAt: true, festivalId: true } } },
    });
    const resolved = [...new Set(stakes.filter((s) => s.market.status === "RESOLVED").map((s) => s.marketId))];
    const festivals = [...new Set(stakes.map((s) => s.market.festivalId).filter((x): x is string => !!x))];
    const outcomes = resolved.length
      ? await tx.marketOutcome.findMany({ where: { marketId: { in: resolved } }, select: { marketId: true, id: true, pool: true } })
      : [];
    const totals = festivals.length
      ? await tx.market.groupBy({ by: ["festivalId"], where: { festivalId: { in: festivals }, status: { in: [...COUNTED] } }, _count: { _all: true } })
      : [];
    const checkins = await tx.pointsEntry.findMany({ where: { userId, reason: "CHECKIN" }, select: { key: true, createdAt: true } });
    const quiz = await tx.pointsEntry.findUnique({ where: { key: `quiz:${userId}` }, select: { id: true } });
    const comment = await tx.comment.findFirst({ where: { userId, status: "VISIBLE" }, select: { id: true } });
    const soul = await countSoul(tx, userId);
    const recruits = await countRecruits(tx, userId);
    const fan = await countFan(tx, userId);
    const bugs = await countBughunter(tx, userId);

    const pools: Pools = new Map();
    for (const o of outcomes) pools.set(o.marketId, (pools.get(o.marketId) ?? new Map<string, number>()).set(o.id, o.pool));
    const festivalTotals = new Map(totals.filter((t) => t.festivalId).map((t) => [t.festivalId!, t._count._all]));

    const updates: Update[] = [
      ...predictionUpdates(stakes, pools, festivalTotals),
      ...checkinHistoryUpdates(checkins),
      { key: "anniversary", set: anniversaryReached(u.createdAt, now) ? 1 : 0 },
      { key: "quiz-master", set: quiz ? 1 : 0 },
      { key: "first-word", set: comment ? 1 : 0 },
      { key: "soul", set: soul },
      { key: "recruiter", set: recruits },
      { key: "fan", set: fan },
      { key: "insider", set: insiderSteps(u) },
      { key: "bughunter", set: bugs },
      { key: "first-1000", set: (earlier[0]?.n ?? FIRST_USERS) < FIRST_USERS ? 1 : 0 },
    ];
    // month-champion is written only by the monthly job (it may already have a row): read every key once
    const rows = await loadRows(tx, userId, ACHIEVEMENTS.map((a) => a.key));
    await applyUpdates(tx, userId, updates, now, rows);
    await tx.user.update({ where: { id: userId }, data: { achievementsAt: now }, select: { id: true } });
    return true;
  }, { timeout: 30_000 });
}
```

- [ ] **Step 4: Run** — `npx vitest run src/lib/achievements && npx tsc --noEmit` → PASS. (If `tsc` rejects `market.groupBy` with `festivalId: { in }` typing, cast the `by` result as in `routes/shop.ts`.)

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements/counters.ts api/src/lib/achievements/backfill.ts api/src/lib/achievements/backfill.test.ts
git commit -m "api: ленивый подсчёт ачивок одного пользователя при первом чтении"
```

---

### Task 7: Trigger wiring — predictions (stake, settlement)

**Files:**
- Create: `api/src/lib/achievements/on-predictions.ts`
- Test: `api/src/lib/achievements/on-predictions.test.ts`
- Modify: `api/src/lib/points/stake.ts`, `api/src/lib/points/settle.ts`, `api/src/lib/points/settle.test.ts`, `api/src/routes/markets.test.ts`

- [ ] **Step 1: Write the failing test** — `on-predictions.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { onMarketSettled, onStakePlaced } from "./on-predictions";

const now = new Date("2026-12-13T10:00:00Z");
function db(spec: FakeSpec) {
  const saved: { userId: string; key: string; update: Record<string, unknown> }[] = [];
  const tx = fakePrisma({
    $queryRaw: (sql: string) => (sql.includes("FOR UPDATE") ? [{ achievementsAt: new Date(), bannedAt: null }] : [{ n: 5 }]),
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: { where: { userId_key: { userId: string; key: string } }; update: Record<string, unknown> }) => {
      saved.push({ ...a.where.userId_key, update: a.update });
      return {};
    },
    $executeRaw: 1,
    ...spec,
  });
  return { tx, saved };
}

describe("onStakePlaced", () => {
  it("first stake, whole festival and whole season", async () => {
    const { tx, saved } = db({ "market.count": 2, "stake.findMany": [{ marketId: "m1" }, { marketId: "m2" }] });
    await onStakePlaced(tx, { userId: "u1", festivalId: "F1", now });
    expect(saved.map((s) => s.key)).toEqual(["first-stake", "whole-festival", "whole-season"]);
  });
  it("no festival → only first stake; uninitialised user → nothing", async () => {
    const a = db({});
    await onStakePlaced(a.tx, { userId: "u1", festivalId: null, now });
    expect(a.saved.map((s) => s.key)).toEqual(["first-stake"]);
    const b = db({ $queryRaw: () => [{ achievementsAt: null, bannedAt: null }] });
    await onStakePlaced(b.tx, { userId: "u1", festivalId: "F1", now });
    expect(b.saved).toEqual([]);
  });
});

describe("onMarketSettled", () => {
  const stakes = [
    { userId: "u1", outcomeId: "a", amount: 10 },
    { userId: "u2", outcomeId: "b", amount: 290 },
    { userId: "u3", outcomeId: "a", amount: 5 }, { userId: "u3", outcomeId: "b", amount: 5 }, // hedge
    { userId: null, outcomeId: "a", amount: 1 },
  ];
  it("counts winners, resets losers, skips uninitialised and banned (filtered in the query)", async () => {
    let asked: unknown;
    const { tx, saved } = db({
      "user.findMany": (a: { where: unknown }) => { asked = a.where; return [{ id: "u1" }, { id: "u2" }, { id: "u3" }]; },
      "userAchievement.findMany": [{ userId: "u1", key: "sniper", progress: 2, current: 2, tier: 0 }],
    });
    await onMarketSettled(tx, { stakes, winnerId: "a", refund: false, now });
    expect(asked).toMatchObject({ achievementsAt: { not: null }, bannedAt: null });
    // winner share = (10 + 5 + 1) / 311 ≈ 5.1%: «Против толпы» yes, «Ран гуд» no; 10 points staked: no «Крупная ставка»
    const u1 = saved.filter((s) => s.userId === "u1").map((s) => [s.key, s.update.progress, s.update.current]);
    expect(u1).toEqual([["bullseye", 1, 0], ["sniper", 3, 3], ["against-crowd", 1, 0]]);
    expect(saved.filter((s) => s.userId === "u2")).toEqual([]); // a loss on an empty row changes nothing
    expect(saved.filter((s) => s.userId === "u3").map((s) => s.key)).toEqual([]); // hedge = loss
  });
  it("a refund or a void counts nothing", async () => {
    const { tx, saved } = db({ "user.findMany": () => { throw new Error("must not read"); } });
    await onMarketSettled(tx, { stakes, winnerId: "a", refund: true, now });
    await onMarketSettled(tx, { stakes, winnerId: null, refund: true, now });
    expect(saved).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/achievements/on-predictions.test.ts` → FAIL.

- [ ] **Step 3: Implement** — `on-predictions.ts`:

```ts
// api/src/lib/achievements/on-predictions.ts — stake placed (in placeStake's transaction) and market settled (in
// settleMarket's transaction, after the payouts). Both are increments, so they share the action's transaction.
import type { Tx } from "../points/ledger";
import { marketResult, seasonStart, settleUpdates, wholeFestivalDone, winnerShare } from "./evaluate";
import { applyUpdates, loadRows, lockForAchievements, type Rows } from "./progress";
import { EMPTY_ROW, type Update } from "./rows";

const COUNTED = ["OPEN", "CLOSED", "RESOLVED"] as const;
export const SETTLE_KEYS = ["bullseye", "sniper", "against-crowd", "big-stake", "run-good"];

export async function onStakePlaced(tx: Tx, s: { userId: string; festivalId: string | null; now: Date }): Promise<void> {
  if (!(await lockForAchievements(tx, s.userId))) return;
  const rows = await loadRows(tx, s.userId, ["first-stake", "whole-festival", "whole-season"]);
  const ups: Update[] = [{ key: "first-stake", set: 1 }];
  if (s.festivalId) {
    if (rows.get("whole-festival")!.tier === 0) {
      const total = await tx.market.count({ where: { festivalId: s.festivalId, status: { in: [...COUNTED] } } });
      const mine = await tx.stake.findMany({
        where: { userId: s.userId, market: { festivalId: s.festivalId, status: { in: [...COUNTED] } } },
        distinct: ["marketId"], select: { marketId: true },
      });
      if (wholeFestivalDone(mine.length, total)) ups.push({ key: "whole-festival", set: 1 });
    }
    if (rows.get("whole-season")!.tier === 0) {
      const r = await tx.$queryRaw<{ n: number }[]>`
        SELECT count(DISTINCT m."festivalId")::int AS "n" FROM "Stake" s JOIN "Market" m ON m."id" = s."marketId"
        WHERE s."userId" = ${s.userId} AND s."createdAt" >= ${seasonStart(s.now)} AND m."festivalId" IS NOT NULL AND m."status" <> 'VOID'`;
      ups.push({ key: "whole-season", set: r[0]?.n ?? 0 });
    }
  }
  await applyUpdates(tx, s.userId, ups, s.now, rows);
}

/** The settlement already holds FOR UPDATE on every staker (lockUsers), so no second lock per user here. */
export async function onMarketSettled(
  tx: Tx,
  m: { stakes: { userId: string | null; outcomeId: string; amount: number }[]; winnerId: string | null; refund: boolean; now: Date },
): Promise<void> {
  if (m.refund || m.winnerId === null) return; // a void or a refund is neither a win nor a miss
  const winnerId = m.winnerId;
  const lines = new Map<string, { outcomeId: string; amount: number }[]>();
  for (const st of m.stakes) if (st.userId) lines.set(st.userId, [...(lines.get(st.userId) ?? []), st]);
  if (lines.size === 0) return;
  const active = await tx.user.findMany({
    where: { id: { in: [...lines.keys()] }, achievementsAt: { not: null }, bannedAt: null },
    select: { id: true },
  });
  if (active.length === 0) return;
  const ids = active.map((u) => u.id).sort();
  const found = await tx.userAchievement.findMany({
    where: { userId: { in: ids }, key: { in: SETTLE_KEYS } },
    select: { userId: true, key: true, progress: true, current: true, tier: true },
  });
  const share = winnerShare(m.stakes, winnerId);
  for (const id of ids) {
    const rows: Rows = new Map(SETTLE_KEYS.map((k) => [k, EMPTY_ROW]));
    for (const r of found) if (r.userId === id) rows.set(r.key, { progress: r.progress, current: r.current, tier: r.tier });
    const mine = lines.get(id)!;
    const result = marketResult(mine, winnerId, false)!;
    const staked = mine.reduce((n, l) => n + l.amount, 0);
    await applyUpdates(tx, id, settleUpdates({ result, staked, share }, rows.get("sniper")!.current), m.now, rows);
  }
}
```

- [ ] **Step 4: Wire into the actions.**
  - `api/src/lib/points/stake.ts`: the `peek` select gets `festivalId: true`; after `tx.marketOutcome.update(…)` and before reading the balance add `await onStakePlaced(tx, { userId: i.userId, festivalId: peek.festivalId, now: i.now });` (import from `../achievements/on-predictions`). The stake already holds `FOR SHARE` on the market and the ledger update has locked the user row: same order as settlement (market → users), no new deadlock order.
  - `api/src/lib/points/settle.ts`: after the referral-shares block and before `return`, add `await onMarketSettled(tx, { stakes, winnerId, refund: s.refund, now: new Date() });`.
  - `api/src/lib/points/settle.test.ts`: at the top, `const ach = vi.hoisted(() => ({ fn: vi.fn() })); vi.mock("../achievements/on-predictions", () => ({ onMarketSettled: ach.fn }));`; add a test: settle «o1» → `expect(ach.fn).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ winnerId: "o1", refund: false }))`; void → called with `refund: true`.
  - `api/src/routes/markets.test.ts`: `vi.mock("../lib/achievements/on-predictions", () => ({ onStakePlaced: vi.fn() }))` so the stake tests keep their fixtures; add `"market.findUnique"` fixtures' `festivalId: null` where the peek row is scripted (the projection throws on a missing key — the error message names it).

- [ ] **Step 5: Run** — `npx vitest run src/lib/achievements src/lib/points src/routes/markets.test.ts src/routes/agent/markets.test.ts && npx tsc --noEmit` → PASS (add the same `vi.mock` to `agent/markets.test.ts` if it settles through the real `settleMarket`).

- [ ] **Step 6: Commit**

```bash
git add api/src/lib/achievements/on-predictions.ts api/src/lib/achievements/on-predictions.test.ts api/src/lib/points/stake.ts api/src/lib/points/settle.ts api/src/lib/points/settle.test.ts api/src/routes/markets.test.ts api/src/routes/agent/markets.test.ts
git commit -m "api: ачивки прогнозов — при ставке и при расчёте рынка"
```

---

### Task 8: Trigger wiring — check-in, quiz, comment

**Files:**
- Create: `api/src/lib/achievements/on-daily.ts`
- Test: `api/src/lib/achievements/on-daily.test.ts`
- Modify: `api/src/lib/points/referral.ts`, `api/src/lib/points/checkin.ts`, `api/src/routes/me.ts`, `api/src/routes/comments.ts`, `api/src/routes/me.test.ts`, `api/src/routes/comments.test.ts`

- [ ] **Step 1: Write the failing test** — `on-daily.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { onCheckin, onCommentCreated, onQuizPassed } from "./on-daily";

const now = new Date("2026-12-13T04:00:00Z"); // 07:00 MSK
function db(spec: FakeSpec, active: Record<string, boolean> = { u1: true, inv: true }) {
  const saved: [string, string, Record<string, unknown>][] = [];
  const tx = fakePrisma({
    $queryRaw: (_sql: string, values: unknown[]) => [{ achievementsAt: active[values[0] as string] ? new Date() : null, bannedAt: null }],
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: { where: { userId_key: { userId: string; key: string } }; update: Record<string, unknown> }) => {
      saved.push([a.where.userId_key.userId, a.where.userId_key.key, a.update]);
      return {};
    },
    $executeRaw: 1,
    ...spec,
  });
  return { tx, saved };
}

describe("onCheckin", () => {
  it("extends the run after yesterday's bonus and counts an early morning", async () => {
    const { tx, saved } = db({
      "userAchievement.findMany": [{ key: "regular", progress: 6, current: 6, tier: 0 }],
      "pointsEntry.findUnique": { id: "y" },
    });
    await onCheckin(tx, { userId: "u1", inviterId: null, yesterdayKey: "checkin:u1:2026-12-12", now });
    expect(saved.map(([, k, u]) => [k, u.progress, u.current])).toEqual([["regular", 7, 7], ["early-bird", 1, 0]]);
  });
  it("the friend's third bonus day counts for the inviter", async () => {
    const { tx, saved } = db({ "pointsEntry.findUnique": null, "pointsEntry.count": 3 });
    await onCheckin(tx, { userId: "u1", inviterId: "inv", yesterdayKey: "k", now });
    expect(saved.filter(([u]) => u === "inv").map(([, k, u]) => [k, u.progress])).toEqual([["recruiter", 1]]);
  });
  it("not on the fourth; an uninitialised friend still counts for an initialised inviter", async () => {
    const a = db({ "pointsEntry.findUnique": null, "pointsEntry.count": 4 });
    await onCheckin(a.tx, { userId: "u1", inviterId: "inv", yesterdayKey: "k", now });
    expect(a.saved.filter(([u]) => u === "inv")).toEqual([]);
    const b = db({ "pointsEntry.findUnique": null, "pointsEntry.count": 3 }, { u1: false, inv: true });
    await onCheckin(b.tx, { userId: "u1", inviterId: "inv", yesterdayKey: "k", now });
    expect(b.saved.map(([u, k]) => [u, k])).toEqual([["inv", "recruiter"]]);
  });
});

describe("quiz and comment", () => {
  it("set their single tier once", async () => {
    const { tx, saved } = db({});
    await onQuizPassed(tx, { userId: "u1", now });
    await onCommentCreated(tx, { userId: "u1", now });
    expect(saved.map(([, k]) => k)).toEqual(["quiz-master", "first-word"]);
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/achievements/on-daily.test.ts` → FAIL.

- [ ] **Step 3: Implement** — `on-daily.ts`:

```ts
// api/src/lib/achievements/on-daily.ts — check-in (+ the inviter's «Рекрутер»), quiz, first comment. Each runs inside
// the action's transaction (lib/points/checkin.ts, POST /me/quiz, POST /posts/:id/comments).
import type { Tx } from "../points/ledger";
import { RECRUIT_DAYS, checkinUpdates } from "./evaluate";
import { applyUpdates, loadRows, lockForAchievements } from "./progress";

/** A granted check-in. `yesterdayKey` = checkinKey(user, now − 1 day) (passed in: lib/points/checkin.ts owns the format). */
export async function onCheckin(tx: Tx, c: { userId: string; inviterId: string | null; yesterdayKey: string; now: Date }): Promise<void> {
  if (await lockForAchievements(tx, c.userId)) {
    const rows = await loadRows(tx, c.userId, ["regular", "early-bird"]);
    const yesterday = await tx.pointsEntry.findUnique({ where: { key: c.yesterdayKey }, select: { id: true } });
    await applyUpdates(tx, c.userId, checkinUpdates({ yesterdayDone: !!yesterday, regularCurrent: rows.get("regular")!.current, at: c.now }), c.now, rows);
  }
  if (!c.inviterId) return;
  // exactly the friend's RECRUIT_DAYS-th bonus day: one +1 per friend, ever (check-ins are once a day)
  const days = await tx.pointsEntry.count({ where: { userId: c.userId, reason: "CHECKIN" } });
  if (days !== RECRUIT_DAYS || !(await lockForAchievements(tx, c.inviterId))) return;
  await applyUpdates(tx, c.inviterId, [{ key: "recruiter", add: 1 }], c.now);
}

/** A 10/10 quiz run (verifyQuiz true = no mistakes). */
export async function onQuizPassed(tx: Tx, q: { userId: string; now: Date }): Promise<void> {
  if (!(await lockForAchievements(tx, q.userId))) return;
  await applyUpdates(tx, q.userId, [{ key: "quiz-master", set: 1 }], q.now);
}

export async function onCommentCreated(tx: Tx, c: { userId: string; now: Date }): Promise<void> {
  if (!(await lockForAchievements(tx, c.userId))) return;
  await applyUpdates(tx, c.userId, [{ key: "first-word", set: 1 }], c.now);
}
```

- [ ] **Step 4: Wire into the actions.**
  - `api/src/lib/points/referral.ts`: `lockWithInviter` returns the inviter id:

```ts
/** Locks the user and their inviter (if any) in id order: for a check-in or quiz that may credit the inviter. Returns the inviter id. */
export async function lockWithInviter(tx: Tx, userId: string): Promise<string | null> {
  const u = await tx.user.findUnique({ where: { id: userId }, select: { referredById: true } });
  await lockUsers(tx, [userId, u?.referredById]);
  return u?.referredById ?? null;
}
```

  - `api/src/lib/points/checkin.ts`: `const inviterId = await lockWithInviter(tx, userId);` and after the `creditReferrer` line: `if (granted) await onCheckin(tx, { userId, inviterId, yesterdayKey: checkinKey(userId, new Date(now.getTime() - 86_400_000)), now });` (import from `../achievements/on-daily`). Update the header comment: «+10 once per UTC day; achievements: Регуляр, Ранняя пташка, the inviter's Рекрутер».
  - `api/src/routes/me.ts` quiz: inside the transaction after the `creditReferrer` line: `if (perfect) await onQuizPassed(tx, { userId, now: new Date() });`.
  - `api/src/routes/comments.ts` `POST /posts/:id/comments`: after `bumpCommentCount(…)` inside the transaction: `await onCommentCreated(tx, { userId: req.userId!, now: new Date() });` (the author's row is already locked by the `FOR UPDATE` at the top).
  - Tests: in `me.test.ts` and `comments.test.ts` add `const daily = vi.hoisted(() => ({ onCheckin: vi.fn(), onQuizPassed: vi.fn(), onCommentCreated: vi.fn() })); vi.mock("../lib/achievements/on-daily", () => daily);`. Add: «a perfect quiz calls onQuizPassed; an imperfect one doesn't» in `me.test.ts` `POST /me/quiz`; «a created comment calls onCommentCreated» in `comments.test.ts`. Check-in route tests (if any call the real `checkin`) need `"user.findUnique": { referredById: null }` as before — unchanged.

- [ ] **Step 5: Run** — `npx vitest run src/lib src/routes/me.test.ts src/routes/comments.test.ts && npx tsc --noEmit` → PASS.

- [ ] **Step 6: Commit**

```bash
git add api/src/lib/achievements/on-daily.ts api/src/lib/achievements/on-daily.test.ts api/src/lib/points/referral.ts api/src/lib/points/checkin.ts api/src/routes/me.ts api/src/routes/comments.ts api/src/routes/me.test.ts api/src/routes/comments.test.ts
git commit -m "api: ачивки бонуса дня, квиза и первого комментария; Рекрутер на третий день друга"
```

---

### Task 9: Trigger wiring — recounts (❤️, follows, profile)

**Files:**
- Create: `api/src/lib/achievements/recount.ts`
- Test: `api/src/lib/achievements/recount.test.ts`
- Modify: `api/src/routes/comments.ts`, `api/src/routes/subscriptions.ts`, `api/src/routes/me.ts`, `api/src/routes/me-accounts.ts` and their tests

- [ ] **Step 1: Write the failing test** — `recount.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { recount } from "./recount";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

function db(spec: FakeSpec) {
  const saved: [string, number][] = [];
  h.db = fakePrisma({
    $queryRaw: (sql: string) => (sql.includes("FOR UPDATE") ? [{ achievementsAt: new Date(), bannedAt: null }] : [{ n: 10 }]),
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: { where: { userId_key: { key: string } }; update: { progress: number } }) => {
      saved.push([a.where.userId_key.key, a.update.progress]);
      return {};
    },
    $executeRaw: 1,
    ...spec,
  });
  return saved;
}

describe("recount", () => {
  it("soul: distinct likers of the author's visible comments", async () => {
    const s = db({});
    await recount("soul", "u1");
    expect(s).toEqual([["soul", 10]]);
  });
  it("fan and insider and bughunter", async () => {
    const s = db({ "subscription.count": 10, "user.findUnique": { avatarUrl: "a", nickname: "pokerfox", telegramId: null }, "feedback.count": 1 });
    await recount("fan", "u1");
    await recount("insider", "u1");
    await recount("bughunter", "u1");
    expect(s).toEqual([["fan", 10], ["insider", 2], ["bughunter", 1]]);
  });
  it("skips the count once gold", async () => {
    const s = db({ "userAchievement.findMany": [{ key: "fan", progress: 10, current: 0, tier: 1 }], "subscription.count": () => { throw new Error("no count"); } });
    await recount("fan", "u1");
    expect(s).toEqual([]);
  });
  it("never throws (logged)", async () => {
    db({ $queryRaw: () => { throw new Error("db down"); } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(recount("fan", "u1")).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/achievements/recount.test.ts` → FAIL.

- [ ] **Step 3: Implement** — `recount.ts`:

```ts
// api/src/lib/achievements/recount.ts — achievements recomputed from the DB right after an action committed (❤️ on a
// comment → its author's «Душа компании», follow → «Фанат», profile → «Свой человек», report fixed → «Багхантер»).
// A recount never fails the action: errors are logged, and the next recount of the same key heals a miss.
import { prisma } from "../prisma";
import type { Tx } from "../points/ledger";
import { achievementByKey, maxTier } from "./catalog";
import { countBughunter, countFan, countInsider, countSoul } from "./counters";
import { applyUpdates, loadRows, lockForAchievements } from "./progress";

export type RecountKey = "soul" | "fan" | "insider" | "bughunter";
const COUNT: Record<RecountKey, (tx: Tx, userId: string) => Promise<number>> = {
  soul: countSoul, fan: countFan, insider: countInsider, bughunter: countBughunter,
};

export async function recount(key: RecountKey, userId: string, now = new Date()): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      if (!(await lockForAchievements(tx, userId))) return;
      const rows = await loadRows(tx, userId, [key]);
      if (rows.get(key)!.tier >= maxTier(achievementByKey(key)!)) return; // gold already: skip the count
      await applyUpdates(tx, userId, [{ key, set: await COUNT[key](tx, userId) }], now, rows);
    });
  } catch (e) {
    console.error(`[achievements] recount ${key} for ${userId} failed:`, e);
  }
}
```

- [ ] **Step 4: Wire into the routes** (import `recount` from `../lib/achievements/recount`; each call is `await`ed — it never throws):
  - `api/src/routes/comments.ts` `POST /comments/:id/reactions`: keep a flag `let created = false;` set to `true` right after a successful `prisma.commentReaction.create`; after the on/off block: `if (on && created) await recount("soul", comment.userId);`. A repeated «on» (P2002) and «off» recount nothing.
  - `api/src/routes/subscriptions.ts` `POST /subscriptions`: after `subscription.create`: `if ("playerId" in target) await recount("fan", req.userId!);`.
  - `api/src/routes/me.ts`: `PATCH /me/profile` — in both branches that write a nickname (the case-only change and the full change), after the successful update and before `res.json`: `await recount("insider", req.userId!);`. `PUT /me/avatar` — after `prisma.user.update`: same call. (`DELETE /me/avatar` never raises the count: no call.)
  - `api/src/routes/me-accounts.ts` `POST /me/accounts/telegram`: after the transaction succeeds (`forgetUser(userId)` line): `await recount("insider", userId);`.
  - Tests: in `comments.test.ts`, `me.test.ts`, `me-accounts.test.ts` and a new `api/src/routes/subscriptions.test.ts` (the route has no test yet; harness from `me-shop.test.ts`, router mounted at `/subscriptions`, fixtures `player.findUnique: { id: "p1" }`, `mediaSource.findUnique: { id: "s1" }`, `subscription.create: { id: "sub1", userId: "u1", playerId: "p1" }`) add `const rc = vi.hoisted(() => ({ recount: vi.fn() })); vi.mock("../lib/achievements/recount", () => rc);` and assert: ❤️ on (created) → `recount("soul", <author id>)`; P2002 or off → not called; follow a player → `recount("fan", "u1")`, follow a media source → not called; nickname set / avatar uploaded / Telegram linked → `recount("insider", …)`.

- [ ] **Step 5: Run** — `npx vitest run src/lib/achievements src/routes && npx tsc --noEmit` → PASS.

- [ ] **Step 6: Commit**

```bash
git add api/src/lib/achievements/recount.ts api/src/lib/achievements/recount.test.ts api/src/routes/comments.ts api/src/routes/subscriptions.ts api/src/routes/me.ts api/src/routes/me-accounts.ts api/src/routes/comments.test.ts api/src/routes/me.test.ts api/src/routes/me-accounts.test.ts
git commit -m "api: пересчёт ачивок после лайка, подписки и изменения профиля"
```

(also `git add api/src/routes/subscriptions.test.ts`.)

---

### Task 10: «Багхантер» — operator marks a report fixed

**Files:**
- Create: `api/src/routes/agent/feedback.ts`, `api/src/routes/agent/feedback.test.ts`
- Modify: `api/src/routes/agent/index.ts`, `parser/src/newsroom/cli.ts`, `parser/src/newsroom/guard.ts`, `parser/src/newsroom/cli.test.ts`, `parser/src/newsroom/guard.test.ts`

- [ ] **Step 1: Write the failing API test** — `agent/feedback.test.ts`, harness copied from `api/src/routes/agent/shop.test.ts` (same app setup with `requireAgentSecret` and the `x-agent-secret` header that file uses), plus `const rc = vi.hoisted(() => ({ recount: vi.fn() })); vi.mock("../../lib/achievements/recount", () => rc);`:

```ts
describe("GET /agent/feedback", () => {
  it("lists NEW by default, oldest first", async () => {
    let where: unknown;
    const r = await call({ "feedback.findMany": (a: { where: unknown }) => { where = a.where; return [{ id: "f1", kind: "BUG", status: "NEW", text: "broken", pageUrl: null, createdAt: new Date(), user: { id: "u1", nickname: "pokerfox", email: null } }]; } }, "/agent/feedback");
    expect(r.status).toBe(200);
    expect(where).toEqual({ status: "NEW" });
    expect(r.body.feedback[0]).toMatchObject({ id: "f1", kind: "BUG" });
  });
  it("rejects an unknown status", async () => {
    expect((await call({}, "/agent/feedback?status=FIXED")).status).toBe(400);
  });
});

describe("POST /agent/feedback/:id/done", () => {
  it("moves NEW/IN_PROGRESS to DONE and recounts the author's «Багхантер»", async () => {
    const r = await call({
      "feedback.findUnique": { id: "f1", status: "NEW", userId: "u1" },
      "feedback.updateMany": { count: 1 },
    }, "/agent/feedback/f1/done", "POST");
    expect(r.body).toEqual({ id: "f1", status: "DONE" });
    expect(rc.recount).toHaveBeenCalledWith("bughunter", "u1");
  });
  it("404 unknown, 409 already done, no recount for an anonymous report", async () => {
    expect((await call({ "feedback.findUnique": null }, "/agent/feedback/x/done", "POST")).status).toBe(404);
    expect((await call({ "feedback.findUnique": { id: "f1", status: "DONE", userId: "u1" } }, "/agent/feedback/f1/done", "POST")).status).toBe(409);
    rc.recount.mockClear();
    await call({ "feedback.findUnique": { id: "f2", status: "NEW", userId: null }, "feedback.updateMany": { count: 1 } }, "/agent/feedback/f2/done", "POST");
    expect(rc.recount).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run it** — `cd $WT/api && npx vitest run src/routes/agent/feedback.test.ts` → FAIL.

- [ ] **Step 3: Implement** — `agent/feedback.ts`:

```ts
// api/src/routes/agent/feedback.ts — operator side of site feedback (nr-admin feedback list | done). DONE on a BUG/DATA
// report counts for its author's «Багхантер» (lib/achievements). The Notion mirror's status is not changed here.
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { sendError } from "../../lib/httpError";
import { recount } from "../../lib/achievements/recount";
import type { FeedbackStatus } from "../../generated/prisma/client";

const router = Router();
const STATUSES = new Set<FeedbackStatus>(["NEW", "IN_PROGRESS", "DONE"]);

// GET /agent/feedback[?status=NEW|IN_PROGRESS|DONE] — default NEW, oldest first, 100
router.get("/feedback", asyncHandler(async (req, res) => {
  const status = (typeof req.query.status === "string" ? req.query.status : "NEW") as FeedbackStatus;
  if (!STATUSES.has(status)) { sendError(res, 400, "invalid_status", "status: NEW | IN_PROGRESS | DONE"); return; }
  const feedback = await prisma.feedback.findMany({
    where: { status }, orderBy: { createdAt: "asc" }, take: 100,
    select: { id: true, kind: true, status: true, text: true, pageUrl: true, createdAt: true, user: { select: { id: true, nickname: true, email: true } } },
  });
  res.json({ feedback });
}));

// POST /agent/feedback/:id/done — the problem is fixed
router.post("/feedback/:id/done", asyncHandler(async (req, res) => {
  const fb = await prisma.feedback.findUnique({ where: { id: req.params.id as string }, select: { id: true, status: true, userId: true } });
  if (!fb) { sendError(res, 404, "not_found", "Feedback not found"); return; }
  if (fb.status === "DONE") { sendError(res, 409, "already_done", "Already DONE"); return; }
  const moved = await prisma.feedback.updateMany({ where: { id: fb.id, status: { in: ["NEW", "IN_PROGRESS"] } }, data: { status: "DONE" } });
  if (moved.count === 0) { sendError(res, 409, "already_done", "Status changed"); return; }
  if (fb.userId) await recount("bughunter", fb.userId);
  res.json({ id: fb.id, status: "DONE" });
}));

export default router;
```

Mount in `api/src/routes/agent/index.ts`: `import feedback from "./feedback";` and `router.use(feedback);` after `router.use(shop);`.

- [ ] **Step 4: CLI (failing tests first)** — `parser/src/newsroom/cli.test.ts`, next to the shop tests:

```ts
  it("feedback list passes the status filter", async () => {
    const calls = stubFetch();
    await run(["feedback", "list", "--status", "IN_PROGRESS"], { operator: true });
    expect(calls.some((x) => x.url === "http://api/agent/feedback?status=IN_PROGRESS")).toBe(true);
  });
  it("feedback done posts to the report", async () => {
    const calls = stubFetch();
    await run(["feedback", "done", "f1"], { operator: true });
    expect(calls.some((x) => x.url === "http://api/agent/feedback/f1/done")).toBe(true);
  });
  it("feedback commands are operator-only", async () => {
    stubFetch();
    await expect(run(["feedback", "done", "f1"], { operator: false })).rejects.toThrow(/operator command/);
  });
```

and in `guard.test.ts` extend the operator-only `it.each` list with `"feedback list", "feedback done"`. Run `cd $WT/parser && npx vitest run src/newsroom/cli.test.ts src/newsroom/guard.test.ts` → FAIL. Then:
  - `guard.ts`: add `"feedback list", "feedback done",` to `OPERATOR_COMMANDS` after the shop line.
  - `cli.ts` help, after the shop lines:

```
feedback list [--status NEW|IN_PROGRESS|DONE]   (operator: parser/bin/nr-admin; site reports, oldest first; default NEW)
feedback done <feedbackId>   (operator: parser/bin/nr-admin; the problem is fixed — a BUG/DATA report counts for the author's «Багхантер»)
```

  - `cli.ts` dispatch, after `case "shop cancel"`:

```ts
    case "feedback list": return api().get(`/agent/feedback${typeof flags.status === "string" ? `?status=${enc(flags.status)}` : ""}`);
    case "feedback done": return api().post(`/agent/feedback/${enc(pos())}/done`, {});
```

- [ ] **Step 5: Run** — `cd $WT/api && npx vitest run src/routes/agent && npx tsc --noEmit`; `cd $WT/parser && npx vitest run src/newsroom/cli.test.ts src/newsroom/guard.test.ts && npx tsc --noEmit` → PASS.

- [ ] **Step 6: Commit**

```bash
git add api/src/routes/agent/feedback.ts api/src/routes/agent/feedback.test.ts api/src/routes/agent/index.ts parser/src/newsroom/cli.ts parser/src/newsroom/guard.ts parser/src/newsroom/cli.test.ts parser/src/newsroom/guard.test.ts
git commit -m "feedback: nr-admin feedback list | done — исправленный отчёт засчитывается в «Багхантер»"
```

---

### Task 11: Scheduled jobs — «Год с нами», «Чемпион месяца»

**Files:**
- Create: `api/src/lib/achievements/jobs.ts`, `api/src/lib/achievements/jobs.test.ts`, `api/src/jobs/achievements-cron.ts`
- Modify: `api/src/index.ts`, `ops/DEPLOY.md`

- [ ] **Step 1: Write the failing test** — `jobs.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { runAnniversaries, runMonthChampions, MONTH_CHAMPION_CONFIG } from "./jobs";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

function db(spec: FakeSpec) {
  const saved: [string, string, number][] = [];
  const raw: string[] = [];
  h.db = fakePrisma({
    $queryRaw: (sql: string, values: unknown[]) => {
      raw.push(sql);
      if (sql.includes("FOR UPDATE")) return [{ achievementsAt: values[0] === "fresh" ? null : new Date(), bannedAt: null }];
      return [];
    },
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: { where: { userId_key: { userId: string; key: string } }; update: { progress: number } }) => {
      saved.push([a.where.userId_key.userId, a.where.userId_key.key, a.update.progress]);
      return {};
    },
    $executeRaw: 1,
    ...spec,
  });
  return { saved, raw };
}

describe("runAnniversaries", () => {
  it("awards users whose year has passed, from the date windows only", async () => {
    let where: { OR: unknown[] } | undefined;
    const { saved } = db({
      "user.findFirst": { createdAt: new Date("2025-01-10T00:00:00Z") },
      "user.findMany": (a: { where: { OR: unknown[] } }) => {
        where = a.where;
        return [{ id: "u1", createdAt: new Date("2025-12-13T08:00:00Z") }, { id: "u2", createdAt: new Date("2025-12-13T23:00:00Z") }];
      },
    });
    expect(await runAnniversaries(new Date("2026-12-13T21:10:00Z"))).toBe(1);
    expect(where!.OR).toHaveLength(1);
    expect(saved).toEqual([["u1", "anniversary", 1]]);
  });
});

describe("runMonthChampions", () => {
  it("ranks every finished month once, top 100 by net profit; writes even uninitialised users; remembers the month", async () => {
    let stored: unknown;
    const { saved, raw } = db({
      "config.findUnique": { value: "2026-11" },
      "market.findFirst": { resolvedAt: new Date("2026-11-05T00:00:00Z") },
      $queryRaw: (sql: string, values: unknown[]) => {
        raw.push(sql);
        if (sql.includes("FOR UPDATE")) return [{ achievementsAt: values[0] === "fresh" ? null : new Date(), bannedAt: null }];
        if (sql.includes("GROUP BY")) return [{ userId: "top", net: 900 }, { userId: "fresh", net: 50 }];
        return [];
      },
      "config.upsert": (a: { update: unknown }) => { stored = a.update; return {}; },
    });
    expect(await runMonthChampions(new Date("2027-01-01T00:30:00Z"))).toEqual(["2026-12"]);
    expect(saved).toEqual([["top", "month-champion", 3], ["fresh", "month-champion", 2]]);
    expect(stored).toEqual({ value: "2026-12" });
    expect(raw.find((s) => s.includes("GROUP BY"))).toContain('"bannedAt" IS NULL');
    expect(MONTH_CHAMPION_CONFIG).toBe("achievements.monthChampion");
  });
  it("nothing to do in the same month", async () => {
    db({ "config.findUnique": { value: "2026-12" }, "market.findFirst": { resolvedAt: new Date("2026-11-05T00:00:00Z") } });
    expect(await runMonthChampions(new Date("2027-01-31T20:00:00Z"))).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/achievements/jobs.test.ts` → FAIL.

- [ ] **Step 3: Implement** — `jobs.ts`:

```ts
// api/src/lib/achievements/jobs.ts — the only scheduled achievement work (run daily by jobs/achievements-cron.ts):
// «Год с нами» for users registered on this date in past years, «Чемпион месяца» for each finished MSK month.
import { prisma } from "../prisma";
import { prizeMonth } from "../shop/month";
import { anniversaryReached, anniversaryWindows, championLevel, monthStartUtc, monthsToRun, nextMonth } from "./evaluate";
import { applyUpdates, lockForAchievements } from "./progress";

export const MONTH_CHAMPION_CONFIG = "achievements.monthChampion";
const TOP = 100;

/** Returns how many users got «Год с нами» now. Range scans on User(createdAt): ~2 days of sign-ups per past year. */
export async function runAnniversaries(now: Date): Promise<number> {
  const first = await prisma.user.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } });
  if (!first) return 0;
  const windows = anniversaryWindows(now, first.createdAt);
  if (windows.length === 0) return 0;
  const users = await prisma.user.findMany({
    where: {
      OR: windows.map((w) => ({ createdAt: { gte: w.from, lt: w.to } })),
      achievementsAt: { not: null }, // not counted yet = the backfill gives it
      bannedAt: null,
      achievements: { none: { key: "anniversary", tier: { gte: 1 } } },
    },
    select: { id: true, createdAt: true },
  });
  let n = 0;
  for (const u of users) {
    if (!anniversaryReached(u.createdAt, now)) continue;
    const got = await prisma.$transaction(async (tx) => {
      if (!(await lockForAchievements(tx, u.id))) return 0;
      return (await applyUpdates(tx, u.id, [{ key: "anniversary", set: 1 }], now)).length;
    });
    if (got) n++;
  }
  return n;
}

/**
 * Monthly ranking of MSK month M: Σ(payout − amount) of the user's stakes in markets RESOLVED in M (= their STAKE +
 * PAYOUT/REFUND ledger entries of those markets), net > 0, not banned; ties → earlier sign-up. Top 100 get level
 * 3 / 2 / 1 (#1 / top 10 / top 100), counted or not (the backfill never computes this key). Months already done are
 * remembered in Config; a missed month is caught up on the next run.
 */
export async function runMonthChampions(now: Date): Promise<string[]> {
  const last = (await prisma.config.findUnique({ where: { key: MONTH_CHAMPION_CONFIG }, select: { value: true } }))?.value ?? null;
  const first = await prisma.market.findFirst({ where: { status: "RESOLVED", resolvedAt: { not: null } }, orderBy: { resolvedAt: "asc" }, select: { resolvedAt: true } });
  if (!first?.resolvedAt) return [];
  const months = monthsToRun(last, prizeMonth(first.resolvedAt), now);
  for (const month of months) {
    const from = monthStartUtc(month);
    const to = monthStartUtc(nextMonth(month));
    const ranked = await prisma.$queryRaw<{ userId: string; net: number }[]>`
      SELECT s."userId", SUM(COALESCE(s."payout", 0) - s."amount")::int AS "net"
      FROM "Stake" s JOIN "Market" m ON m."id" = s."marketId" JOIN "User" u ON u."id" = s."userId"
      WHERE m."status" = 'RESOLVED' AND m."resolvedAt" >= ${from} AND m."resolvedAt" < ${to} AND u."bannedAt" IS NULL
      GROUP BY s."userId", u."createdAt"
      HAVING SUM(COALESCE(s."payout", 0) - s."amount") > 0
      ORDER BY "net" DESC, u."createdAt" ASC
      LIMIT ${TOP}`;
    for (const [i, r] of ranked.entries()) {
      await prisma.$transaction(async (tx) => {
        if (!(await lockForAchievements(tx, r.userId, { evenUninitialised: true }))) return;
        await applyUpdates(tx, r.userId, [{ key: "month-champion", set: championLevel(i + 1) }], now);
      });
    }
    await prisma.config.upsert({ where: { key: MONTH_CHAMPION_CONFIG }, create: { key: MONTH_CHAMPION_CONFIG, value: month }, update: { value: month } });
  }
  return months;
}
```

`api/src/jobs/achievements-cron.ts`:

```ts
// api/src/jobs/achievements-cron.ts — daily at 00:10 Moscow: «Год с нами» and «Чемпион месяца» (lib/achievements/jobs.ts).
// Everything else about achievements is event-driven. Idempotent (ledger keys + max), so an overlap or a rerun is harmless.
import cron from "node-cron";
import { runAnniversaries, runMonthChampions } from "../lib/achievements/jobs";
import { streamsCronEnabled } from "./streams-cron";

let running: Promise<void> | null = null;
let task: ReturnType<typeof cron.schedule> | null = null;

async function run(): Promise<void> {
  const now = new Date();
  const years = await runAnniversaries(now).catch((e) => { console.error("[achievements] anniversaries failed:", e); return 0; });
  const months = await runMonthChampions(now).catch((e) => { console.error("[achievements] month champions failed:", e); return []; });
  if (years || months.length) console.log(`[achievements] anniversaries ${years}, months ranked ${months.join(", ") || "none"}`);
}

function tick(): Promise<void> {
  if (running) return running;
  running = run().finally(() => { running = null; });
  return running;
}

/** `ACHIEVEMENTS_CRON` = off | false | 0 | no disables it in this process (default on). */
export function startAchievementsCron() {
  if (!streamsCronEnabled(process.env.ACHIEVEMENTS_CRON)) {
    console.log("[achievements] Cron disabled (ACHIEVEMENTS_CRON=off)");
    return;
  }
  void tick(); // catch up after a deploy
  task = cron.schedule("10 0 * * *", () => void tick(), { timezone: "Europe/Moscow" });
  console.log("[achievements] Cron started (daily 00:10 MSK)");
}

export async function stopAchievementsCron(): Promise<void> {
  await task?.stop();
  task = null;
  await running;
}
```

`api/src/index.ts`: import `{ startAchievementsCron, stopAchievementsCron }`, call `startAchievementsCron();` after `startNotifyCron();`, and `stopAchievementsCron()` in the `stopJobs` `Promise.all`; the shutdown comment lists «streams, notifications, achievements». `ops/DEPLOY.md` line 50 (**api:** env list): add «`ACHIEVEMENTS_CRON` (default on; `off` disables the daily achievements job)».

- [ ] **Step 4: Run** — `npx vitest run src/lib/achievements src/jobs && npx tsc --noEmit` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements/jobs.ts api/src/lib/achievements/jobs.test.ts api/src/jobs/achievements-cron.ts api/src/index.ts ops/DEPLOY.md
git commit -m "api: ежедневная задача ачивок — «Год с нами» и «Чемпион месяца»"
```

---

### Task 12: API routes, contracts, history

**Files:**
- Create: `api/src/contracts/achievements.ts`, `api/src/lib/achievements/dto.ts`, `api/src/routes/achievements.ts` (+ test), `api/src/routes/me-achievements.ts` (+ test)
- Modify: `api/src/contracts/index.ts`, `api/src/contracts/activity.ts`, `api/src/routes/me.ts`, `api/src/routes/me-activity.ts`, `api/src/routes/me-activity.test.ts`, `api/src/routes/me.test.ts`, `api/src/index.ts`, `api/test/contractFixtures.ts` (if it breaks), `web/src/types/contracts.d.ts` (generated)

- [ ] **Step 1: Contracts** — `api/src/contracts/achievements.ts`:

```ts
// api/src/contracts/achievements.ts — GET /achievements (catalog) and GET /me/achievements (routes/achievements.ts, routes/me-achievements.ts).
import { z } from "zod";

export const achievementSectionSchema = z.enum(["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SPECIAL"]);
export const achievementMedalSchema = z.enum(["locked", "bronze", "silver", "gold", "special"]);

export const achievementTierSchema = z.object({
  threshold: z.int(),
  points: z.int(),
  label: z.string().nullable().describe("Shown instead of the threshold (month-champion: «топ-100»)"),
  labelEn: z.string().nullable(),
});

export const achievementSchema = z.object({
  key: z.string(),
  number: z.int().describe("The design's card number (gaps = part 5b)"),
  section: achievementSectionSchema,
  icon: z.string().describe("fluent-emoji name: /icons/achievements/<icon>.svg"),
  rarity: z.enum(["standard", "special"]),
  secret: z.boolean(),
  title: z.string().nullable().describe("null: a secret one not earned by this viewer"),
  titleEn: z.string().nullable(),
  description: z.string().nullable(),
  descriptionEn: z.string().nullable(),
  tiers: z.array(achievementTierSchema),
});

export const achievementsSchema = z.object({
  total: z.int(),
  totalPoints: z.int(),
  sections: z.array(achievementSectionSchema),
  items: z.array(achievementSchema),
});

export const myAchievementSchema = z.object({
  key: z.string(),
  progress: z.int(),
  current: z.int().describe("Streaks (regular, sniper): the current run"),
  tier: z.int(),
  medal: achievementMedalSchema,
  tierAt: z.string().nullable().describe("When the tier last went up"),
});

export const myAchievementsSchema = z.object({
  items: z.array(myAchievementSchema).describe("Only achievements with progress; absent = 0"),
  revealed: z.array(achievementSchema).describe("Earned secret achievements, with their texts"),
  showcase: z.array(z.string()).max(3).describe("Keys for the /me showcase, best first"),
  earned: z.int().describe("Points earned from achievements"),
});
```

Register in `contracts/index.ts` (import the five schemas; entries after `EquipBody`): `AchievementSection`, `AchievementMedal`, `AchievementTier`, `Achievement`, `Achievements`, `MyAchievement`, `MyAchievements`. In `contracts/activity.ts`: add `"ACHIEVEMENT"` to `pointsReasonSchema`, and to `pointsHistoryEntrySchema`:

```ts
  achievement: z.object({ key: z.string(), title: z.string(), titleEn: z.string() }).nullable()
    .describe("ACHIEVEMENT: which achievement"),
```

- [ ] **Step 2: Write the failing route tests.**

`api/src/routes/achievements.test.ts` (public, no auth; harness like `routes/shop.test.ts`):

```ts
it("GET /achievements lists the 21 with a hidden secret", async () => {
  const r = await fetch(base + "/achievements").then((x) => x.json());
  const body = achievementsSchema.parse(r);
  expect(body.total).toBe(21);
  expect(body.totalPoints).toBe(4690);
  const secret = body.items.find((i) => i.key === "run-good")!;
  expect(secret).toMatchObject({ secret: true, title: null, description: null, icon: "four-leaf-clover" });
  expect(body.items.find((i) => i.key === "goat")!.title).toBe("GOAT");
});
```

`api/src/routes/me-achievements.test.ts` — harness from `me-shop.test.ts` (mount `/me` with `requireAuth` + the router), plus `const bf = vi.hoisted(() => ({ ensureAchievements: vi.fn() })); vi.mock("../lib/achievements/backfill", () => bf);`:

```ts
describe("GET /me/achievements", () => {
  it("counts me first, then returns rows with medals, revealed secrets, showcase and points", async () => {
    const r = await call({
      "userAchievement.findMany": [
        { key: "bullseye", progress: 22, current: 0, tier: 1, tierAt: new Date("2026-12-12T10:00:00Z") },
        { key: "run-good", progress: 1, current: 0, tier: 1, tierAt: new Date("2026-12-13T10:00:00Z") },
        { key: "regular", progress: 4, current: 2, tier: 0, tierAt: null },
        { key: "night-session", progress: 3, current: 0, tier: 1, tierAt: null }, // not in this catalog: dropped
      ],
    }, "/me/achievements");
    expect(bf.ensureAchievements).toHaveBeenCalledWith("u1");
    const body = myAchievementsSchema.parse(r.body);
    expect(body.items.map((i) => [i.key, i.medal])).toEqual([["bullseye", "bronze"], ["run-good", "special"], ["regular", "locked"]]);
    expect(body.revealed.map((a) => [a.key, a.title])).toEqual([["run-good", "Ран гуд"]]);
    expect(body.showcase).toEqual(["run-good", "bullseye"]);
    expect(body.earned).toBe(240);
  });
  it("a banned user is not counted", async () => {
    bf.ensureAchievements.mockClear();
    await call({ "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() }, "userAchievement.findMany": [] }, "/me/achievements");
    expect(bf.ensureAchievements).not.toHaveBeenCalled();
  });
});
```

In `me-activity.test.ts` add: an entry `{ reason: "ACHIEVEMENT", key: "ach:u1:soul:1", note: "soul:1", … }` → `achievement: { key: "soul", title: "Душа компании", titleEn: "Life of the party" }`; other entries get `achievement: null` (update their expectations). In `me.test.ts` add `vi.mock("../lib/achievements/backfill", () => ({ ensureAchievements: vi.fn().mockResolvedValue(false) }))` and a test: `GET /me/points` calls it with `"u1"` (not for a banned user).

Run `npx vitest run src/routes/achievements.test.ts src/routes/me-achievements.test.ts src/routes/me-activity.test.ts src/routes/me.test.ts` → FAIL.

- [ ] **Step 3: Implement.**

`api/src/lib/achievements/dto.ts`:

```ts
// api/src/lib/achievements/dto.ts — the catalog as the API shows it (contracts/achievements.ts).
import { ACHIEVEMENTS, SECTIONS, TOTAL_POINTS, type Achievement } from "./catalog";

/** `reveal` = show a secret one's texts (the viewer earned it). */
export const achievementDto = (a: Achievement, reveal: boolean) => {
  const hide = !!a.secret && !reveal;
  return {
    key: a.key, number: a.number, section: a.section, icon: a.icon, rarity: a.rarity, secret: !!a.secret,
    title: hide ? null : a.title, titleEn: hide ? null : a.titleEn,
    description: hide ? null : a.description, descriptionEn: hide ? null : a.descriptionEn,
    tiers: a.tiers.map((t) => ({ threshold: t.threshold, points: t.points, label: t.label ?? null, labelEn: t.labelEn ?? null })),
  };
};

export const catalogDto = () => ({
  total: ACHIEVEMENTS.length,
  totalPoints: TOTAL_POINTS,
  sections: [...SECTIONS],
  items: ACHIEVEMENTS.map((a) => achievementDto(a, false)),
});
```

`api/src/routes/achievements.ts`:

```ts
// api/src/routes/achievements.ts — GET /achievements: the public catalog (no auth; same for everyone, secrets hidden).
import { Router } from "express";
import { catalogDto } from "../lib/achievements/dto";

const router = Router();
const BODY = catalogDto();

router.get("/", (_req, res) => {
  res.set("Cache-Control", "public, max-age=300");
  res.json(BODY);
});

export default router;
```

Mount in `api/src/index.ts`: `app.use("/achievements", achievementsRouter);` after `app.use("/shop", shopRouter);`.

`api/src/routes/me-achievements.ts`:

```ts
// api/src/routes/me-achievements.ts — GET /me/achievements. Mounted inside routes/me.ts, behind its requireAuth.
// The first read counts the user's achievements from the DB (lib/achievements/backfill.ts).
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import type { AuthRequest } from "../middleware/auth";
import { ensureAchievements } from "../lib/achievements/backfill";
import { achievementByKey } from "../lib/achievements/catalog";
import { achievementDto } from "../lib/achievements/dto";
import { earnedIn, medalOf, pickShowcase } from "../lib/achievements/medal";

const router = Router();

router.get("/achievements", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  if (!req.userBanned) await ensureAchievements(userId);
  const rows = await prisma.userAchievement.findMany({
    where: { userId },
    select: { key: true, progress: true, current: true, tier: true, tierAt: true },
  });
  const known = rows.flatMap((r) => {
    const a = achievementByKey(r.key);
    return a ? [{ r, a }] : [];
  });
  res.json({
    items: known.map(({ r, a }) => ({
      key: r.key, progress: r.progress, current: r.current, tier: r.tier, medal: medalOf(a, r.tier), tierAt: r.tierAt?.toISOString() ?? null,
    })),
    revealed: known.filter(({ r, a }) => a.secret && r.tier > 0).map(({ a }) => achievementDto(a, true)),
    showcase: pickShowcase(known.map(({ r }) => r)),
    earned: known.reduce((s, { r, a }) => s + earnedIn(a, r.tier), 0),
  });
}));

export default router;
```

`api/src/routes/me.ts`: `import meAchievementsRouter from "./me-achievements";` + `router.use(meAchievementsRouter);` after `meShopRouter`; in `GET /me/points`, right before `res.json(…)`: `if (!req.userBanned) void ensureAchievements(userId).catch((e) => console.error("[achievements] backfill failed:", e));` (import from `../lib/achievements/backfill`). The pre-read inside `ensureAchievements` makes this one primary-key read for an already counted user.

`api/src/routes/me-activity.ts`:

```ts
const ACH = "ach:"; // ACHIEVEMENT key = ach:<userId>:<achievement key>:<tier> (lib/achievements/progress.ts)

/** The achievement of an ACHIEVEMENT entry; null for any other entry or a key no longer in the catalog. */
const achievementOf = (key: string) => {
  if (!key.startsWith(ACH)) return null;
  const a = achievementByKey(key.split(":")[2] ?? "");
  return a ? { key: a.key, title: a.title, titleEn: a.titleEn } : null;
};
```

and `achievement: achievementOf(r.key),` in the entry object (import `achievementByKey` from `../lib/achievements/catalog`).

- [ ] **Step 4: Contracts out** — `npm run contracts`; fix `src/contracts/contracts.test.ts` / `test/contractFixtures.ts` if a fixture of `PointsHistoryEntry` now misses `achievement`.

- [ ] **Step 5: Run** — `npx vitest run && npx tsc --noEmit` (whole API) → PASS. `cd $WT/web && npx tsc --noEmit` — fix web fixtures that build a `PointsHistoryEntry` (e.g. `entry-text.test.ts` `e()` gets `achievement: null`).

- [ ] **Step 6: Commit**

```bash
git add api/src/contracts/achievements.ts api/src/contracts/index.ts api/src/contracts/activity.ts api/src/lib/achievements/dto.ts api/src/routes/achievements.ts api/src/routes/achievements.test.ts api/src/routes/me-achievements.ts api/src/routes/me-achievements.test.ts api/src/routes/me.ts api/src/routes/me.test.ts api/src/routes/me-activity.ts api/src/routes/me-activity.test.ts api/src/index.ts web/src/types/contracts.d.ts web/src/widgets/points-history/lib/entry-text.test.ts
git commit -m "api: GET /achievements и /me/achievements, ачивки в истории очков"
```

(add `api/test/contractFixtures.ts` / `api/src/contracts/contracts.test.ts` if changed.)

---

### Task 13: Web — icons and the `achievement` entity

**Files:**
- Create: `web/public/icons/achievements/*.svg` (21), `web/public/icons/achievements/LICENSE.md`
- Create: `web/src/entities/achievement/index.ts`, `api/queries.ts`, `api/use-achievements.ts`, `lib/achievement.ts`, `lib/achievement.test.ts`, `ui/achievement-medal.tsx`, `ui/achievement-showcase.tsx`
- Modify: `web/src/types/api.ts`

- [ ] **Step 1: Icons** — download into a fresh folder, check, then move in:

```bash
mkdir -p /private/tmp/claude-501/ach-icons && cd /private/tmp/claude-501/ach-icons
for n in crossed-fingers bullseye fire face-with-monocle money-mouth-face game-die 1st-place-medal calendar alarm-clock rooster party-popper brain speech-balloon red-heart handshake star-struck smiling-face-with-sunglasses bug sparkles four-leaf-clover goat; do
  curl -sf "https://api.iconify.design/fluent-emoji/$n.svg" -o "$n.svg" || echo "MISSING $n"
done
grep -L "<svg" *.svg; grep -l "<script\|onload=\|href=\"http" *.svg   # both must print nothing
ls | wc -l   # 21
mkdir -p $WT/web/public/icons/achievements && cp *.svg $WT/web/public/icons/achievements/
```

`web/public/icons/achievements/LICENSE.md`:

```
Fluent Emoji by Microsoft — MIT License (https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE). Fetched via api.iconify.design/fluent-emoji.
Names match the catalog's `icon` field (api/src/lib/achievements/catalog.ts).
```

- [ ] **Step 2: Types** — `web/src/types/api.ts` re-exports `Achievement, AchievementMedal, AchievementSection, AchievementTier, Achievements, MyAchievement, MyAchievements` (alphabetical with the others).

- [ ] **Step 3: Write the failing test** — `entities/achievement/lib/achievement.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import type { Achievement, MyAchievement } from "@/types/api";
import { cardProgress } from "./achievement";

const tier = (threshold: number, points: number, label: string | null = null) => ({ threshold, points, label, labelEn: label });
const a = (x: Partial<Achievement>): Achievement => ({
  key: "bullseye", number: 2, section: "PREDICTIONS", icon: "bullseye", rarity: "standard", secret: false,
  title: "В точку", titleEn: "Bullseye", description: "d", descriptionEn: "d", tiers: [tier(10, 40), tier(50, 100), tier(200, 300)], ...x,
});
const mine = (x: Partial<MyAchievement>): MyAchievement => ({ key: "bullseye", progress: 0, current: 0, tier: 0, medal: "locked", tierAt: null, ...x });

describe("cardProgress", () => {
  it("counts to the next tier", () => {
    expect(cardProgress(a({}), mine({ progress: 22, tier: 1, medal: "bronze" }), null)).toMatchObject({
      tier: 1, medal: "bronze", count: { value: 22, target: 50 }, pct: 0.44, points: [40, 100, 300], received: false, isNew: false,
    });
  });
  it("caps at the last tier; locked without my row", () => {
    expect(cardProgress(a({}), mine({ progress: 260, tier: 3, medal: "gold" }), null)).toMatchObject({ count: { value: 200, target: 200 }, pct: 1, received: true });
    expect(cardProgress(a({}), undefined, null)).toMatchObject({ tier: 0, medal: "locked", count: { value: 0, target: 10 } });
  });
  it("no counter for single-step and labelled tiers", () => {
    expect(cardProgress(a({ tiers: [tier(1, 20)] }), mine({ progress: 1, tier: 1, medal: "gold" }), null)).toMatchObject({ count: null, pct: null, received: true });
    expect(cardProgress(a({ tiers: [tier(1, 40, "топ-100"), tier(2, 100, "топ-10"), tier(3, 300, "№1")] }), undefined, null).count).toBeNull();
  });
  it("new when the tier went up after the previous visit", () => {
    const m = mine({ tier: 1, medal: "bronze", tierAt: "2026-12-13T10:00:00Z" });
    expect(cardProgress(a({}), m, Date.parse("2026-12-12T00:00:00Z")).isNew).toBe(true);
    expect(cardProgress(a({}), m, Date.parse("2026-12-14T00:00:00Z")).isNew).toBe(false);
    expect(cardProgress(a({}), m, null).isNew).toBe(false);
  });
});
```

Run `cd $WT/web && npx vitest run src/entities/achievement` → FAIL.

- [ ] **Step 4: Implement.**

`lib/achievement.ts`:

```ts
// web/src/entities/achievement/lib/achievement.ts — what an achievement card shows (pure).
import type { Achievement, AchievementMedal, MyAchievement } from "@/types/api";

/** localStorage: the previous /achievements visit (ms), for the «new» mark. */
export const SEEN_STORAGE_KEY = "pl:achievements-seen";

export type CardProgress = {
  tier: number;
  medal: AchievementMedal;
  /** «22 / 50»: only for counted tiers (no labels, last threshold above 1) */
  count: { value: number; target: number } | null;
  /** bar fill 0..1, same condition as count */
  pct: number | null;
  points: number[];
  /** every tier reached */
  received: boolean;
  /** the tier went up after the previous visit */
  isNew: boolean;
};

export function cardProgress(a: Achievement, mine: MyAchievement | undefined, seenAt: number | null): CardProgress {
  const tier = mine?.tier ?? 0;
  const progress = mine?.progress ?? 0;
  const last = a.tiers[a.tiers.length - 1];
  const counted = a.tiers.every((t) => t.label === null) && last.threshold > 1;
  const target = (a.tiers[tier] ?? last).threshold;
  return {
    tier,
    medal: mine?.medal ?? "locked",
    count: counted ? { value: Math.min(progress, target), target } : null,
    pct: counted ? Math.min(progress / target, 1) : null,
    points: a.tiers.map((t) => t.points),
    received: tier >= a.tiers.length,
    isNew: !!mine?.tierAt && seenAt !== null && Date.parse(mine.tierAt) > seenAt,
  };
}
```

`api/queries.ts`:

```ts
// web/src/entities/achievement/api/queries.ts — GET /achievements (public; also prefetched on the server) and GET /me/achievements.
import { queryOptions } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { Achievements, MyAchievements } from "@/types/api";

export const ACHIEVEMENTS_KEY = ["achievements"] as const;
export const MY_ACHIEVEMENTS_KEY = ["me", "achievements"] as const;

/** The catalog changes only with a deploy. The server passes `init`; the key never depends on it. */
export const achievementsQuery = (init?: RequestInit) =>
  queryOptions({ queryKey: ACHIEVEMENTS_KEY, queryFn: () => apiFetch<Achievements>("/achievements", init), staleTime: 10 * 60 * 1000 });

/** My progress; the first call also counts my past activity on the server. */
export const myAchievementsQuery = (token: string | undefined) =>
  queryOptions({
    queryKey: MY_ACHIEVEMENTS_KEY,
    queryFn: () => apiFetchWithError<MyAchievements>("/me/achievements", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 30 * 1000,
  });
```

`api/use-achievements.ts`:

```ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { useAccessToken } from "@/shared/api";
import { achievementsQuery, myAchievementsQuery } from "./queries";

export const useAchievements = () => useQuery(achievementsQuery());

/** Waits for the session: disabled for a guest. */
export const useMyAchievements = () => useQuery(myAchievementsQuery(useAccessToken()));
```

`ui/achievement-medal.tsx`:

```tsx
// web/src/entities/achievement/ui/achievement-medal.tsx — the round medal: ring by medal (design dcNNcTIh2C `.m`), fluent-emoji icon.
import type { AchievementMedal as Medal } from "@/types/api";
import { cn } from "@/lib/utils";

const BRONZE = "conic-gradient(#C98A55,#7A4A22,#E6B48A,#7A4A22,#C98A55)";
const RING: Record<Medal, string> = {
  locked: BRONZE,
  bronze: BRONZE,
  silver: "conic-gradient(#E8EEF5,#8C99A8,#FFFFFF,#8C99A8,#E8EEF5)",
  gold: "conic-gradient(#F7D774,#B8862B,#FFF1B8,#B8862B,#F7D774)",
  special: "conic-gradient(#FF3D8B,#FFB547,#A675FF,#FF3D8B)",
};

export type AchievementMedalProps = {
  icon: string;
  medal: Medal;
  /** md = 60 px card medal, sm = 30 px showcase medal */
  size: "sm" | "md";
  /** accessible name; without it the medal is decoration */
  label?: string;
  className?: string;
};

export const AchievementMedal = ({ icon, medal, size, label, className }: AchievementMedalProps) => (
  <span
    className={cn(
      "grid shrink-0 place-items-center rounded-full",
      size === "md" ? "size-[60px] p-1" : "size-[30px] p-0.5",
      medal === "locked" && "opacity-50 grayscale",
      className,
    )}
    style={{ background: RING[medal] }}
    {...(label ? { role: "img", "aria-label": label, title: label } : { "aria-hidden": true })}
  >
    <span className="grid size-full place-items-center rounded-full bg-surface-2">
      <span
        className={size === "md" ? "size-[30px]" : "size-4"}
        style={{ background: `url(/icons/achievements/${icon}.svg) center / contain no-repeat` }}
      />
    </span>
  </span>
);
```

`ui/achievement-showcase.tsx`:

```tsx
"use client";
// web/src/entities/achievement/ui/achievement-showcase.tsx — up to 3 best medals (the API picks them) for /me, linking to /achievements.
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useAchievements, useMyAchievements } from "../api/use-achievements";
import { AchievementMedal } from "./achievement-medal";

export const AchievementShowcase = () => {
  const t = useTranslations("achievements");
  const locale = useLocale();
  const { data: catalog } = useAchievements();
  const { data: mine } = useMyAchievements();
  if (!catalog || !mine || mine.showcase.length === 0) return null;
  const all = new Map([...catalog.items, ...mine.revealed].map((a) => [a.key, a]));
  const medal = new Map(mine.items.map((i) => [i.key, i.medal]));
  return (
    <Link href="/achievements" aria-label={t("showcase")} className={cn("flex w-fit gap-1.5 rounded-full", FOCUS_RING)}>
      {mine.showcase.flatMap((key) => {
        const a = all.get(key);
        if (!a) return [];
        const title = (locale === "en" ? a.titleEn : a.title) ?? t("secretTitle");
        return [<AchievementMedal key={key} icon={a.icon} medal={medal.get(key) ?? "locked"} size="sm" label={title} />];
      })}
    </Link>
  );
};
```

`index.ts`:

```ts
// web/src/entities/achievement/index.ts — achievements: catalog, my progress, medal, showcase. Import from "@/entities/achievement" only.
export { ACHIEVEMENTS_KEY, MY_ACHIEVEMENTS_KEY, achievementsQuery } from "./api/queries";
export { useAchievements, useMyAchievements } from "./api/use-achievements";
export { cardProgress, SEEN_STORAGE_KEY, type CardProgress } from "./lib/achievement";
export { AchievementMedal } from "./ui/achievement-medal";
export { AchievementShowcase } from "./ui/achievement-showcase";
```

Messages used here (`achievements.showcase`, `achievements.secretTitle`) are added in Task 14 — add them now to both `web/messages/ru.json` and `en.json` inside a new top-level `"achievements"` object if the messages-parity test runs in this task: RU `"showcase": "Мои ачивки"`, `"secretTitle": "Секретная ачивка"`; EN `"showcase": "My achievements"`, `"secretTitle": "Secret achievement"`.

- [ ] **Step 5: Run** — `cd $WT/web && npx vitest run src/entities/achievement && npx tsc --noEmit && npx eslint src/entities/achievement` → PASS.

- [ ] **Step 6: Commit**

```bash
git add web/public/icons/achievements web/src/entities/achievement web/src/types/api.ts web/messages/ru.json web/messages/en.json
git commit -m "web: сущность ачивок — запросы, медаль, витрина, иконки Fluent Emoji"
```

---

### Task 14: Web — `/achievements` page

**Files:**
- Create: `web/src/widgets/achievements/index.ts`, `model/use-seen-at.ts`, `ui/achievements-view.tsx`, `ui/achievement-section.tsx`, `ui/achievement-card.tsx`
- Create: `web/src/app/[locale]/achievements/page.tsx`
- Modify: `web/src/lib/sitemap.ts`, `web/messages/ru.json`, `web/messages/en.json`

- [ ] **Step 1: Messages** — new top-level `"achievements"` in `ru.json` (keep the two keys from Task 13):

```json
  "achievements": {
    "title": "Ачивки",
    "heading": "Ачивки — {count, plural, one {# задание} few {# задания} many {# заданий} other {# задания}}",
    "lead": "Ачивки не продаются — только заслужить. Главное в ачивке — значок на витрине профиля; все вместе дают {points} очков. У многих три уровня: бронза → серебро → золото.",
    "description": "Задания PokerLife: прогнозы, бонус дня, квиз, комментарии и друзья. За каждый уровень — очки и значок на профиль.",
    "back": "← Магазин",
    "signInPrompt": "Войди, чтобы видеть свой прогресс и получать очки за задания.",
    "signIn": "Войти",
    "received": "получено",
    "secret": "секретная",
    "secretTitle": "Секретная ачивка",
    "secretDescription": "Откроется, когда получишь",
    "new": "Новое",
    "showcase": "Мои ачивки",
    "number": "Ачивка №{n}",
    "sections": {
      "PREDICTIONS": { "title": "Прогнозы", "note": "главный источник ачивок" },
      "REGULARITY": { "title": "Регулярность", "note": "за то, что возвращаешься" },
      "LEARNING": { "title": "Обучение", "note": "квиз «Кто выиграл?»" },
      "COMMUNITY": { "title": "Сообщество", "note": "комментарии, друзья, подписки" },
      "SPECIAL": { "title": "Особые", "note": "редкие и навсегда" }
    }
  },
```

`en.json`, same keys:

```json
  "achievements": {
    "title": "Achievements",
    "heading": "Achievements — {count, plural, one {# challenge} other {# challenges}}",
    "lead": "Achievements can't be bought — only earned. What matters is the badge in your profile showcase; together they give {points} points. Many have three levels: bronze → silver → gold.",
    "description": "PokerLife challenges: predictions, the daily bonus, the quiz, comments and friends. Every level gives points and a profile badge.",
    "back": "← Shop",
    "signInPrompt": "Sign in to see your progress and earn points for challenges.",
    "signIn": "Sign in",
    "received": "earned",
    "secret": "secret",
    "secretTitle": "Secret achievement",
    "secretDescription": "Revealed once you earn it",
    "new": "New",
    "showcase": "My achievements",
    "number": "Achievement #{n}",
    "sections": {
      "PREDICTIONS": { "title": "Predictions", "note": "the main source of achievements" },
      "REGULARITY": { "title": "Regularity", "note": "for coming back" },
      "LEARNING": { "title": "Learning", "note": "the «Who won?» quiz" },
      "COMMUNITY": { "title": "Community", "note": "comments, friends, follows" },
      "SPECIAL": { "title": "Special", "note": "rare and forever" }
    }
  },
```

- [ ] **Step 2: Implement the widget.**

`model/use-seen-at.ts`:

```ts
"use client";
// The previous visit (ms) for the «new» marks; this visit is stored when the page unmounts. null on the first visit.
import { useEffect, useState } from "react";
import { SEEN_STORAGE_KEY } from "@/entities/achievement";

export const useSeenAt = (): number | null => {
  // my progress loads after hydration, so reading storage in the initialiser can't change the server-rendered markup
  const [seenAt] = useState<number | null>(() => (typeof window === "undefined" ? null : Number(localStorage.getItem(SEEN_STORAGE_KEY)) || null));
  useEffect(() => () => localStorage.setItem(SEEN_STORAGE_KEY, String(Date.now())), []);
  return seenAt;
};
```

`ui/achievement-card.tsx`:

```tsx
"use client";
// One achievement (design dcNNcTIh2C `.a`): number, medal, title, description, tier chips, bar, «N / M · +points».
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AchievementMedal, cardProgress } from "@/entities/achievement";
import type { Achievement, MyAchievement } from "@/types/api";

export type AchievementCardProps = { item: Achievement; mine: MyAchievement | undefined; seenAt: number | null };

export const AchievementCard = ({ item, mine, seenAt }: AchievementCardProps) => {
  const t = useTranslations("achievements");
  const locale = useLocale();
  const format = useFormatter();
  const p = cardProgress(item, mine, seenAt);
  const en = locale === "en";
  const title = (en ? item.titleEn : item.title) ?? t("secretTitle");
  const description = (en ? item.descriptionEn : item.description) ?? t("secretDescription");
  const points = p.points.map((n) => `+${formatNumber(format, n)}`).join(" / ");
  const tail = p.received && !p.count ? ` · ${t("received")}` : item.secret && p.tier === 0 ? ` · ${t("secret")}` : "";
  const line = p.count ? `${formatNumber(format, p.count.value)} / ${formatNumber(format, p.count.target)} · ${points}` : `${points}${tail}`;
  return (
    <li className={cn("relative flex gap-3.5 rounded-[14px] border border-ink/9 bg-surface p-3.5", p.isNew && "border-brand shadow-[0_0_0_1px_var(--accent-brand)]")}>
      <span aria-label={t("number", { n: item.number })} className="absolute right-2.5 top-2.5 grid h-[22px] min-w-[26px] place-items-center rounded-full border border-ink/18 bg-surface-2 px-1.5 font-display text-[11px] font-bold">
        {item.number}
      </span>
      <AchievementMedal icon={item.icon} medal={p.medal} size="md" />
      <div className="min-w-0 flex-1 pr-7">
        <b className={cn("block text-sm font-bold", p.tier === 0 && "opacity-60")}>
          {title}
          {p.isNew && <span className="ml-1.5 rounded-full bg-brand px-1.5 py-px text-[10px] font-semibold text-brand-foreground">{t("new")}</span>}
        </b>
        <p className={cn("mt-0.5 text-[12.5px] leading-snug text-muted-foreground", p.tier === 0 && "opacity-60")}>{description}</p>
        {item.tiers.length > 1 && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold text-muted-foreground">
            {item.tiers.map((tier, i) => (
              <span key={tier.threshold} className={cn("rounded-full bg-surface-2 px-[7px] py-0.5", i < p.tier && "bg-brand/16 text-brand-text")}>
                {tier.label ? (en ? tier.labelEn : tier.label) : formatNumber(format, tier.threshold)}
              </span>
            ))}
          </div>
        )}
        {p.pct !== null && (
          <div className="mt-2 h-[5px] overflow-hidden rounded-full bg-surface-2">
            <i className="block h-full rounded-full bg-linear-to-r from-brand to-live" style={{ width: `${Math.round(p.pct * 100)}%` }} />
          </div>
        )}
        <div className="mt-1.5 font-display text-[11.5px] font-semibold text-live-text">{line}</div>
      </div>
    </li>
  );
};
```

`ui/achievement-section.tsx`:

```tsx
// One section of /achievements: heading + note + grid (4 columns on desktop).
import { useTranslations } from "next-intl";
import type { Achievement, AchievementSection as Section, MyAchievement } from "@/types/api";
import { AchievementCard } from "./achievement-card";

export type AchievementSectionProps = { section: Section; items: Achievement[]; mine: Map<string, MyAchievement>; seenAt: number | null };

export const AchievementSection = ({ section, items, mine, seenAt }: AchievementSectionProps) => {
  const t = useTranslations("achievements.sections");
  if (items.length === 0) return null;
  return (
    <section className="mt-9" aria-labelledby={`ach-${section}`}>
      <h2 id={`ach-${section}`} className="flex items-baseline gap-3.5 font-display text-[22px] font-bold tracking-tight">
        {t(`${section}.title`)}
        <span className="font-sans text-sm font-medium tracking-normal text-muted-foreground">{t(`${section}.note`)}</span>
      </h2>
      <ul className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((a) => <AchievementCard key={a.key} item={a} mine={mine.get(a.key)} seenAt={seenAt} />)}
      </ul>
    </section>
  );
};
```

`ui/achievements-view.tsx`:

```tsx
"use client";
// /achievements (design dcNNcTIh2C): header, sign-in prompt for guests, sections of cards. Catalog from the server, my progress on the client.
import { useSession } from "next-auth/react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";
import { formatNumber } from "@/lib/format";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { goToSignIn } from "@/shared/api";
import { useAchievements, useMyAchievements } from "@/entities/achievement";
import { useSeenAt } from "../model/use-seen-at";
import { AchievementSection } from "./achievement-section";

export const AchievementsView = () => {
  const t = useTranslations("achievements");
  const format = useFormatter();
  const { status } = useSession();
  const { data: catalog } = useAchievements();
  const { data: mine } = useMyAchievements();
  const seenAt = useSeenAt();
  if (!catalog) return null;
  const revealed = new Map((mine?.revealed ?? []).map((a) => [a.key, a]));
  const byKey = new Map((mine?.items ?? []).map((i) => [i.key, i]));
  return (
    <div className={cn(PAGE, "pb-16 pt-6 md:pt-10")}>
      <Link href="/shop" className="text-13 font-semibold text-brand-text">{t("back")}</Link>
      <h1 className="mt-3.5 font-display text-[28px] font-bold leading-none tracking-tight md:text-[40px]">{t("heading", { count: catalog.total })}</h1>
      <p className="mt-2.5 max-w-[820px] text-15 text-muted-foreground">{t("lead", { points: formatNumber(format, catalog.totalPoints) })}</p>
      {status === "unauthenticated" && (
        <Tile className="mt-6 flex flex-col items-start gap-4 p-6 md:flex-row md:items-center md:justify-between">
          <p className="text-muted-foreground">{t("signInPrompt")}</p>
          <button type="button" className={pill({ tone: "solid" })} onClick={goToSignIn}>{t("signIn")}</button>
        </Tile>
      )}
      {catalog.sections.map((section) => (
        <AchievementSection
          key={section}
          section={section}
          items={catalog.items.filter((a) => a.section === section).map((a) => revealed.get(a.key) ?? a)}
          mine={byKey}
          seenAt={seenAt}
        />
      ))}
    </div>
  );
};
```

`index.ts`: `export { AchievementsView } from "./ui/achievements-view";` with the header comment `// web/src/widgets/achievements/index.ts — the /achievements page body.`

- [ ] **Step 3: Page** — `web/src/app/[locale]/achievements/page.tsx`:

```tsx
import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { revalidate } from "@/lib/server-data";
import type { Locale } from "@/lib/seo";
import { achievementsQuery } from "@/entities/achievement";
import { AchievementsView } from "@/widgets/achievements";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "achievements" });
  return pageMetadata({ locale, path: "/achievements", title: t("title"), description: t("description") });
}

export default async function AchievementsPage({ params }: Props) {
  setRequestLocale((await params).locale);
  const qc = makeQueryClient();
  // prefetchQuery never throws; the client retries on failure
  await qc.prefetchQuery(achievementsQuery(revalidate(600)));
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <AchievementsView />
    </HydrationBoundary>
  );
}
```

`web/src/lib/sitemap.ts`: after the `/shop/profile` line add `...localizedEntries("/achievements", undefined, { changeFrequency: "weekly", priority: 0.3 }),`. If a sitemap test lists the static paths, add `/achievements` there.

- [ ] **Step 4: Run** — `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint` → PASS (messages parity included). Check `wc -l` of every new `.tsx` ≤ 200.

- [ ] **Step 5: Commit**

```bash
git add web/src/widgets/achievements "web/src/app/[locale]/achievements/page.tsx" web/src/lib/sitemap.ts web/messages/ru.json web/messages/en.json
git commit -m "web: страница /achievements — разделы, карточки с уровнями и прогрессом"
```

(add the sitemap test file if changed.)

---

### Task 15: Web — showcase on `/me`, shop tile, popover row, history text

**Files:**
- Modify: `web/src/features/change-avatar/ui/avatar-picker.tsx`, `web/src/widgets/profile-settings/ui/profile-card.tsx`
- Modify: `web/src/widgets/shop/ui/earn-tiles.tsx`, `web/src/app/[locale]/shop/page.tsx`
- Modify: `web/src/widgets/points-chip/ui/points-popover.tsx`
- Modify: `web/src/widgets/points-history/lib/entry-text.ts`, `entry-text.test.ts`
- Modify: `web/messages/ru.json`, `web/messages/en.json`

- [ ] **Step 1: History text (failing test first)** — in `entry-text.test.ts`:

```ts
  it("achievement names it", () => {
    const achievement = { key: "soul", title: "Душа компании", titleEn: "Life of the party" };
    expect(entryText(e({ reason: "ACHIEVEMENT", delta: 20, achievement }), "en")).toEqual({ title: ["achievement", { title: "Life of the party" }], sub: null });
    expect(entryText(e({ reason: "ACHIEVEMENT", delta: 20 }), "ru")).toEqual({ title: ["achievementPlain"], sub: null });
  });
```

Run `npx vitest run src/widgets/points-history` → FAIL. Implement in `entry-text.ts`, a case before `CHECKIN`:

```ts
    case "ACHIEVEMENT":
      return { title: e.achievement ? ["achievement", { title: pick(e.achievement.title, e.achievement.titleEn, locale) }] : ["achievementPlain"], sub: null };
```

Messages `me.history`: RU `"achievement": "Ачивка: {title}"`, `"achievementPlain": "Ачивка"`; EN `"achievement": "Achievement: {title}"`, `"achievementPlain": "Achievement"`.

- [ ] **Step 2: Showcase on `/me`.** `features/change-avatar/ui/avatar-picker.tsx`: add to its props type `/** shown under the name (the /me achievements showcase, passed by the widget) */ nameSlot?: ReactNode;` and render `{nameSlot}` right after the `<UserName … />` line. `widgets/profile-settings/ui/profile-card.tsx`: `import { AchievementShowcase } from "@/entities/achievement";` and `<AvatarPicker nameSlot={<AchievementShowcase />} />`. The showcase renders nothing until there is something to show.

- [ ] **Step 3: Shop tile** (design `arHZBVq5K_`: fifth tile, accent ring + glow + tinted background, «Ачивки», «Задания → значки», «21 →»). `earn-tiles.tsx`:
  - `Earn.key` gains `"achievements"`, and a field `highlight?: boolean`; add `{ key: "achievements", icon: Medal, amount: null, href: "/achievements", highlight: true }` (import `Medal` from lucide);
  - the value for it: `const { data: ach } = useAchievements();` (from `@/entities/achievement`) and `amount ?? (key === "achievements" ? `${ach?.total ?? ""} →` : t("pool"))`;
  - grid `md:grid-cols-5`; a highlighted tile adds `border-brand bg-brand/10 shadow-[0_0_22px_-2px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]`;
  - messages `shop.earn`: RU `"achievements": "Ачивки"`, `"achievementsSub": "Задания → значки"`; EN `"achievements": "Achievements"`, `"achievementsSub": "Challenges → badges"`.
  - `app/[locale]/shop/page.tsx`: also `await qc.prefetchQuery(achievementsQuery(revalidate(600)));` so the count is in the first paint.
  - Keep `earn-tiles.tsx` ≤ 200 lines.

- [ ] **Step 4: Popover row** (design `Chd2C9loUs`: third «Заработать» row). In `points-popover.tsx` after the «Угадай исход» row:

```tsx
        <PopoverRow
          icon={Medal}
          tone="earn"
          title={t("popover.achievements")}
          sub={t("popover.achievementsSub")}
          value={t("popover.achievementsValue")}
          href="/achievements"
          onNavigate={onNavigate}
        />
```

(`Medal` from lucide.) Messages `shop.popover`: RU `"achievements": "Выполняй задания"`, `"achievementsSub": "Задания со значками на профиль"`, `"achievementsValue": "ачивки"`; EN `"achievements": "Complete challenges"`, `"achievementsSub": "Challenges with profile badges"`, `"achievementsValue": "badges"`. `PopoverRow` renders an earn value with `num text-base`; for a word that is fine (the design shows «ачивки» in that slot).

- [ ] **Step 5: Run** — `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint` → PASS.

- [ ] **Step 6: Commit**

```bash
git add web/src/features/change-avatar/ui/avatar-picker.tsx web/src/widgets/profile-settings/ui/profile-card.tsx web/src/widgets/shop/ui/earn-tiles.tsx "web/src/app/[locale]/shop/page.tsx" web/src/widgets/points-chip/ui/points-popover.tsx web/src/widgets/points-history/lib/entry-text.ts web/src/widgets/points-history/lib/entry-text.test.ts web/messages/ru.json web/messages/en.json
git commit -m "web: витрина ачивок на /me, плитка «Ачивки» в магазине, строка в попапе очков, ачивки в истории"
```

---

### Task 16: Final review and browser check

- [ ] **Step 1: Everything green** — `cd $WT/api && npx vitest run && npx tsc --noEmit && npm run contracts && git diff --exit-code ../web/src/types/contracts.d.ts`; `cd $WT/parser && npx vitest run && npx tsc --noEmit`; `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint`.

- [ ] **Step 2: Local data check** — local dev DB (`docker compose -f docker-compose.dev.yml up -d`, `cd api && npx prisma migrate deploy && npm run seed`), api on a free port (`PORT=4100 ACHIEVEMENTS_CRON=on npm run dev`), web on a free port pointing at it. As the local user: open `/me` → the backfill runs (one `[achievements]` log line at most on error, none otherwise); `psql` check: `SELECT key, progress, tier FROM "UserAchievement" WHERE "userId" = '<id>';` and `SELECT key, delta FROM "PointsEntry" WHERE reason = 'ACHIEVEMENT';` — each tier once; reload `/me` → no new rows. Claim the daily bonus → `regular` row moves. Put ❤️ on another user's comment → that author's `soul` recounted (if they are initialised).

- [ ] **Step 3: Browser** (own Chrome tab): `/achievements` as a guest (catalog, «Секретная ачивка» for #27, sign-in tile, «Ачивки — 21 задание», no 5b cards, no «Сайт и серии»), signed in (rings, chips, bars, «получено», a «Новое» mark after a tier comes up between two visits), mobile width 390; `/me` medals next to the name; `/shop` fifth highlighted tile «21 →»; header popover row → `/achievements`; `/me/predictions` history shows «Ачивка: …». Both locales. Stop the servers, close the tab, `rm -rf web/.next`.

- [ ] **Step 4: Whole-branch review** (subagent, given the diff, not this plan's conclusions): double award paths (ledger keys, `max`, settlement once), the lock order (stake: market → user; settlement: market → users in id order; check-in: user + inviter via `lockUsers`), uninitialised/banned skips, the referral 10% not applied to `ACHIEVEMENT`, query counts per trigger vs the numbers below, migration safety, FSD imports, i18n parity, a11y of medals, `.tsx` sizes.

- [ ] **Step 5: Fix what the review finds; commit each fix separately.**

---

## Performance at 100k users (one place)

- **Storage:** ≤ 21 `UserAchievement` rows per user, only for keys with progress (≤ 2.1 M rows at 100k), primary key `(userId, key)`; every read is by `userId` (+ keys). Ledger: one `PointsEntry` per tier reached (≤ 40 per user over the user's life).
- **Per trigger** (initialised user; an uninitialised one costs 1 locked read, then nothing):
  - stake: lock-read 1 + rows 1 + season count 1 (+ festival 2 while «Весь фестиваль» isn't earned) + ≤ 3 upserts → ≤ 8 statements in the stake transaction; the extra counts stop once earned.
  - settlement: 2 batched reads (flags of all stakers, their rows) + ≤ 5 upserts per initialised staker (+ 2 ledger statements per new tier). 1 000 stakers ≈ 5 000 short statements inside the existing 60 s settlement transaction (a few seconds); refunds and voids cost nothing.
  - check-in: lock-read + rows + yesterday's key lookup + ≤ 2 upserts; the friend's ledger count (index `PointsEntry(userId, createdAt)`, ≤ days since sign-up) only when the user was invited; +3 statements on the friend's 3rd day only.
  - quiz / comment: lock-read + rows + ≤ 1 upsert.
  - ❤️ / follow / profile / bug fixed: one short transaction after the action: lock-read + rows + one count + ≤ 1 upsert; skipped entirely once the key is gold. ❤️ count = the author's visible comments (index `Comment(userId, createdAt)`) joined to reactions by PK.
- **Backfill:** once per user: 14 bounded reads (a primary-key pre-read, then in one transaction) (the user's stakes, their markets' outcomes, festival totals, the user's check-ins — all by indexed `userId` / ids; first-1000 rank stops at 1 000 rows on the new `User(createdAt)` index) + ≤ 21 upserts. Triggered by the user's own visit; no table-wide job.
- **Daily job:** one `User` query per run: `createdAt` range scans (2 days × past years) on `User(createdAt)` + one small transaction per new «Год с нами» (~2 × daily sign-ups a year ago).
- **Monthly job:** one grouped query per finished month over stakes of markets resolved that month (`Stake(marketId, …)`; the `Market` scan is over a few thousand rows — add `@@index([status, resolvedAt])` on `Market` only if it ever shows up in slow logs) + ≤ 100 small transactions.

---

## Open questions for the owner (not blocking)

1. **Check-in day is UTC.** The bonus resets at 03:00 MSK (`checkin.ts` `utcDay`). «Регуляр» counts consecutive bonus days, not MSK calendar days, so the streak matches the button. Move the bonus day to MSK? (Separate change: it moves the reset for everyone.)
2. **Hedge = loss.** Staking on the winner and another outcome in the same market is not a win and breaks «Снайпер». OK?
3. **«Багхантер» needs `nr-admin feedback done <id>`.** The DB never had status changes; the owner marks «Готово» in Notion. Should `done` also set the Notion page to «Готово», or should a sync read Notion status back? Which kinds count: BUG and DATA (now), or BUG only?
4. **GOAT includes «Ран гуд» (#27, section «Особые»)** as asked, and #7 at «№1». That makes GOAT very rare (a #1 month plus a < 5% win). Keep?
5. **«Весь фестиваль» progress bar** («7 / 10 рынков EPT Prague» in the design) is not shown: 5a stores 0/1. A per-festival counter needs extra state; worth it?
6. **Backfill also runs from `GET /me/points`** (background), so active users get their points without opening `/achievements`. The owner's note said `GET /me/achievements`; this is the same lazy per-user path, triggered earlier. OK?
7. **«Первые 1000»** uses the current rank by `createdAt`; deleted accounts shift it, so someone registered as #1003 could get it if earlier accounts are deleted before their first count. Acceptable?
