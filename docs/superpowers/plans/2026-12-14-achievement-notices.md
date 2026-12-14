# Achievement notices (тосты и момент на весь экран) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a user reaches an achievement tier, the site tells them: bronze and one-step ones get a quiet toast, silver a toast with a shine and the tier ladder, gold/special/secret a full-screen moment. Tiers reached while they were away are shown on their next visit.

**Architecture:** The server keeps what each user has already been shown: `UserAchievement.seenTier`. `GET /me/achievements/unseen` returns tiers above it (with texts, points, loudness and the next goal); `POST /me/achievements/seen` moves `seenTier` up. The website polls the unseen list (60 s, on focus, and after every action that already invalidates my achievements, because the query key is a child of `["me","achievements"]`), and one widget mounted in the layout shows toasts/moments and marks them seen.

**Tech Stack:** Express 5 + Prisma 7 + zod contracts (api), Next.js 16 + TanStack Query + next-intl + base-ui Dialog + Tailwind v4 (web), vitest in both.

**Design:** Doop canvas «PokerLife — Redesign» (`xokAQoqFkI`), frame `Tg51hCVTgE` «Очки — уведомление «задание выполнено»». Owner decisions of 2026-12-14 that change the frame:
- One-step achievements (code gives them the gold ring) are announced with the **quiet toast**, like bronze. Full-screen moment = gold of a multi-step one, every `rarity: "special"` one and every secret one.
- **No «На витрину» / «Поставить на витрину»** (the showcase is picked automatically, `medal.ts pickShowcase`). Silver toast keeps «Все ачивки»; the moment gets one button «Смотреть ачивки».
- **No «Поделиться»** for now (no public achievements page).
- The line under the title is a new per-tier text, «за что, конкретно, в прошедшем» (catalog `done` / `doneEn`), written without gendered verbs («3 прогноза подряд без промахов», not «Оставил…»).

**Out of this plan** (separate later plans): the bell / in-site notification feed (frame block 6), Telegram/push for gold and secret ones (a new `NotificationKind`), a manual showcase, sharing.

**Rules decided here (not in the frame):**
- Launch must not flood: the migration marks every tier already earned as seen; the first-read backfill (`ensureAchievements`) marks what it counts as seen, so past activity never toasts.
- A key that went up several tiers before it was shown is one notice: the highest tier, the points of all of them.
- «Не мешаем»: nothing new is shown while any dialog/popover/sheet is open (`[role="dialog"]`) or something is fullscreen (a stream); toasts already on screen pause.
- The bar under a toast is its timer: 6 s quiet, 8 s shine, paused on hover. A moment closes only by hand.
- At most 3 toasts are queued per batch: the front one, two peeking under it; the rest are folded into «+ ещё N ачивок · всего +X» (a link to /achievements). A notice counts as seen when it enters the queue or the fold.
- Toast click → `/achievements#<key>` (cards get `id={key}`).
- The points chip glows when the balance goes up (frame note 1). On phones the chip lives in the ☰ menu, so there is no chip glow there.
- Work in a worktree (memory: keep `main` checked out for newsroom runs). Commit messages end with a blank line + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

## File map

**api**
- `api/prisma/schema.prisma` — `UserAchievement.seenTier`.
- `api/prisma/migrations/20261222120000_achievement_seen_tier/migration.sql` — column + mark all earned as seen.
- `api/src/lib/achievements/catalog.ts` — `done` / `doneEn` on every tier.
- `api/src/lib/achievements/catalog.test.ts` — every tier has both texts.
- `api/src/lib/achievements/notice.ts` (new) — `noticeLevel`, `nextGoal`, `pointsBetween` (pure).
- `api/src/lib/achievements/notice.test.ts` (new).
- `api/src/lib/achievements/backfill.ts` (+ test) — mark counted tiers as seen.
- `api/src/contracts/achievements.ts`, `api/src/contracts/index.ts` — unseen / seen schemas.
- `api/src/routes/me-achievements.ts` (+ test) — `GET /achievements/unseen`, `POST /achievements/seen`.

**web**
- `web/src/types/contracts.d.ts` (generated), `web/src/types/api.ts` — new types.
- `web/src/entities/achievement/api/queries.ts`, `.../api/use-achievements.ts`, `.../index.ts` — unseen query, mark-seen mutation.
- `web/src/entities/achievement/ui/achievement-medal.tsx` — sizes `lg` (56 px) and `xl` (132 px).
- `web/src/widgets/achievement-notices/lib/notice.ts` (+ `notice.test.ts`) — queue split, texts (pure).
- `web/src/widgets/achievement-notices/model/use-hold.ts` — «не мешаем».
- `web/src/widgets/achievement-notices/ui/notice-toast.tsx`, `notice-stack.tsx`, `notice-moment.tsx`, `achievement-notices.tsx`, `index.ts`.
- `web/src/app/globals.css` — keyframes.
- `web/src/widgets/points-chip/ui/points-chip.tsx` — glow when the balance goes up.
- `web/src/widgets/achievements/ui/achievement-card.tsx` — `id={key}` anchor.
- `web/src/app/[locale]/layout.tsx` — mount the widget.
- `web/messages/ru.json`, `web/messages/en.json` — `achievements.notice.*`.

---

### Task 0: Worktree

- [ ] **Step 1:** Create a worktree on a new branch (superpowers:using-git-worktrees), e.g. `git worktree add ../PokerLife-notices -b feat/achievement-notices main`, then `npm ci` in `api` and `web` there. All paths below are relative to the worktree.

---

### Task 1: `seenTier` column and migration

**Files:**
- Modify: `api/prisma/schema.prisma` (model `UserAchievement`, after `tierAt`)
- Create: `api/prisma/migrations/20261222120000_achievement_seen_tier/migration.sql`

- [ ] **Step 1: Schema** — in `model UserAchievement`, after the `tierAt` field add:

```prisma
  /// The highest tier the site has announced (toast / moment, routes/me-achievements.ts). tier > seenTier = not shown yet.
  /// The first-read backfill sets it to `tier`, so past activity is never announced.
  seenTier  Int       @default(0)
```

- [ ] **Step 2: Migration** — create `migration.sql`:

```sql
-- Achievement notices: the highest tier already announced. Everything earned before this release counts as seen,
-- so the launch doesn't flood anyone with toasts.
ALTER TABLE "UserAchievement" ADD COLUMN "seenTier" INTEGER NOT NULL DEFAULT 0;
UPDATE "UserAchievement" SET "seenTier" = "tier";
```

(Check `ls api/prisma/migrations` first: the folder name must sort after the last one, `20261221120000_player_total_earnings`.)

- [ ] **Step 3: Generate the client and apply locally**

Run: `cd api && npx prisma generate && npx prisma migrate deploy` (local dev db from `docker-compose.dev.yml`).
Expected: «1 migration applied», no errors.

- [ ] **Step 4: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/20261222120000_achievement_seen_tier
git commit -m "achievements: seenTier — the tier the site has already announced"
```

---

### Task 2: Per-tier «за что» texts in the catalog

**Files:**
- Modify: `api/src/lib/achievements/catalog.ts`
- Test: `api/src/lib/achievements/catalog.test.ts`

- [ ] **Step 1: Failing test** — append to `catalog.test.ts` (inside a new `describe`):

```ts
describe("tier texts for notices", () => {
  it("every tier says what was done, in both languages", () => {
    for (const a of ACHIEVEMENTS) {
      for (const [i, t] of a.tiers.entries()) {
        expect(t.done.trim(), `${a.key} tier ${i + 1} done`).not.toBe("");
        expect(t.doneEn.trim(), `${a.key} tier ${i + 1} doneEn`).not.toBe("");
      }
    }
  });
});
```

(`ACHIEVEMENTS` is already imported in that file; if not, add it to the import from `./catalog`.)

- [ ] **Step 2: Run** `cd api && npx vitest run src/lib/achievements/catalog.test.ts` — Expected: FAIL (type error / `done` undefined).

- [ ] **Step 3: Implement** — in `AchievementTier` add:

```ts
  /** The notice line under the title: what was done, concrete, no gendered verbs (design Tg51hCVTgE «Тексты»). */
  done: string;
  doneEn: string;
```

Change the helper to `const t = (threshold: number, points: number, done: string, doneEn: string): AchievementTier => ({ threshold, points, done, doneEn });` and give every tier its texts (labelled tiers of `month-champion` get `done`/`doneEn` fields next to `label`):

| key | tiers: done / doneEn |
|---|---|
| first-stake | «Первый прогноз сделан» / "Your first prediction is in" |
| bullseye | «10 угаданных исходов» / "10 correct predictions"; «50 угаданных исходов» / "50 correct predictions"; «200 угаданных исходов» / "200 correct predictions" |
| sniper | «3 прогноза подряд без промахов» / "3 correct predictions in a row"; «5 прогнозов подряд без промахов» / "5 correct predictions in a row"; «10 прогнозов подряд без промахов» / "10 correct predictions in a row" |
| against-crowd | «Угадан исход, на который поставили меньше 20% пула» / "Won on an outcome with under 20% of the pool" |
| big-stake | «Выиграна ставка в 500+ очков» / "Won a stake of 500+ points" |
| whole-festival | «Прогнозы на все рынки серии» / "Predicted every market of a series" |
| month-champion | «Топ-100 прогнозов за месяц» / "Top 100 of the month's predictions"; «Топ-10 прогнозов за месяц» / "Top 10 of the month's predictions"; «№1 в прогнозах за месяц» / "#1 in the month's predictions" |
| whole-season | «Прогнозы на 5 серий за сезон» / "Predicted 5 series this season" |
| regular | «Бонус дня 7 дней подряд» / "Daily bonus 7 days in a row"; «Бонус дня 30 дней подряд» / "Daily bonus 30 days in a row"; «Бонус дня 100 дней подряд» / "Daily bonus 100 days in a row" |
| early-bird | «Пять бонусов дня до 8:00 UTC» / "Five daily bonuses before 8:00 UTC" |
| night-session | «Эфир ночью, между 2:00 и 6:00 UTC» / "Watched live between 2 and 6 a.m. UTC" |
| anniversary | «Год на PokerLife» / "A year on PokerLife" |
| quiz-master | «Квиз «Кто выиграл?» без ошибок» / "A perfect “Who won?” quiz" |
| all-rules | «Правила 3 игр прочитаны» / "Rules of 3 games read"; «Правила 10 игр прочитаны» / "Rules of 10 games read"; «Правила 20 игр прочитаны» / "Rules of 20 games read" |
| glossary | «20 терминов в словаре» / "20 glossary terms looked up"; «100 терминов в словаре» / "100 glossary terms looked up" |
| mix-player | «Квизы по трём разным играм» / "Quizzes on three different games" |
| first-word | «Первый комментарий» / "Your first comment" |
| soul | «10 лайков от разных людей» / "10 likes from different people"; «100 лайков от разных людей» / "100 likes from different people"; «1000 лайков от разных людей» / "1,000 likes from different people" |
| recruiter | «Друг пришёл по твоей ссылке» / "A friend joined from your link"; «5 друзей по твоей ссылке» / "5 friends joined from your link"; «20 друзей по твоей ссылке» / "20 friends joined from your link" |
| fan | «Подписка на 10 игроков» / "Following 10 players" |
| insider | «Профиль заполнен» / "Profile complete" |
| bughunter | «Твой баг исправлен» / "A bug you reported is fixed"; «5 твоих багов исправлены» / "5 bugs you reported are fixed" |
| reader | «20 новостей дочитаны» / "20 stories read to the end"; «100 новостей дочитаны» / "100 stories read to the end"; «500 новостей дочитаны» / "500 stories read to the end" |
| viewer | «5 стримов на сайте» / "5 streams watched on the site"; «25 стримов на сайте» / "25 streams watched on the site" |
| fan-live | «Три дня подряд с серией онлайн» / "Followed a series live three days in a row" |
| first-1000 | «Ты в первой тысяче участников» / "You're one of the first 1,000 members" |
| run-good | «Угадан исход, на который поставили меньше 5% пула» / "Won on an outcome with under 5% of the pool" |

Example of the edited lines:

```ts
  { key: "bullseye", number: 2, section: "PREDICTIONS", title: "В точку", titleEn: "Bullseye",
    description: "Угадывай исходы", descriptionEn: "Get predictions right",
    tiers: [
      t(10, 40, "10 угаданных исходов", "10 correct predictions"),
      t(50, 100, "50 угаданных исходов", "50 correct predictions"),
      t(200, 300, "200 угаданных исходов", "200 correct predictions"),
    ], icon: "bullseye", rarity: "standard" },
```

```ts
    tiers: [
      { threshold: 1, points: 40, label: "топ-100", labelEn: "top 100", done: "Топ-100 прогнозов за месяц", doneEn: "Top 100 of the month's predictions" },
      { threshold: 2, points: 100, label: "топ-10", labelEn: "top 10", done: "Топ-10 прогнозов за месяц", doneEn: "Top 10 of the month's predictions" },
      { threshold: 3, points: 300, label: "№1", labelEn: "#1", done: "№1 в прогнозах за месяц", doneEn: "#1 in the month's predictions" },
    ],
```

The public catalog DTO (`dto.ts achievementDto`) does **not** get these fields: a secret one's text would leak. They go out only in the unseen list (Task 5).

- [ ] **Step 4: Run** `cd api && npx vitest run src/lib/achievements && npx tsc --noEmit` — Expected: PASS, no type errors (test files that build tiers by hand, e.g. `rows.test.ts`, may need `done: "", doneEn: ""` — fix them; they use `Pick<Achievement,"tiers">`-shaped literals).

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements
git commit -m "achievements: per-tier «за что» texts (RU/EN) for the notices"
```

---

### Task 3: Notice rules (pure)

**Files:**
- Create: `api/src/lib/achievements/notice.ts`
- Test: `api/src/lib/achievements/notice.test.ts`

- [ ] **Step 1: Failing test** — `notice.test.ts`:

```ts
// api/src/lib/achievements/notice.test.ts
import { describe, it, expect } from "vitest";
import { achievementByKey } from "./catalog";
import { nextGoal, noticeLevel, pointsBetween } from "./notice";

const A = (key: string) => achievementByKey(key)!;

describe("noticeLevel", () => {
  it("bronze quiet, silver shine, gold of a multi-step one a moment", () => {
    expect(noticeLevel(A("bullseye"), 1)).toBe("quiet");
    expect(noticeLevel(A("bullseye"), 2)).toBe("shine");
    expect(noticeLevel(A("bullseye"), 3)).toBe("moment");
  });
  it("two steps: silver then gold", () => {
    expect(noticeLevel(A("glossary"), 1)).toBe("shine");
    expect(noticeLevel(A("glossary"), 2)).toBe("moment");
  });
  it("one-step standard ones are quiet though their ring is gold (owner 2026-12-14)", () => {
    expect(noticeLevel(A("first-word"), 1)).toBe("quiet");
  });
  it("special and secret ones are always a moment", () => {
    expect(noticeLevel(A("first-1000"), 1)).toBe("moment");
    expect(noticeLevel(A("month-champion"), 1)).toBe("moment");
    expect(noticeLevel(A("run-good"), 1)).toBe("moment");
  });
});

describe("nextGoal", () => {
  it("what is left to the next tier and its medal", () => {
    expect(nextGoal(A("bullseye"), 2, 50)).toEqual({ medal: "gold", left: 150, label: null, labelEn: null });
    expect(nextGoal(A("bullseye"), 1, 10)).toEqual({ medal: "silver", left: 40, label: null, labelEn: null });
  });
  it("at least 1 left; null at the last tier", () => {
    expect(nextGoal(A("bullseye"), 1, 60)).toMatchObject({ left: 1 });
    expect(nextGoal(A("bullseye"), 3, 200)).toBeNull();
    expect(nextGoal(A("first-word"), 1, 1)).toBeNull();
  });
  it("labelled tiers give the label, no count", () => {
    expect(nextGoal(A("month-champion"), 1, 1)).toEqual({ medal: "special", left: null, label: "топ-10", labelEn: "top 10" });
  });
});

describe("pointsBetween", () => {
  it("sums the tiers after `from` up to `to`", () => {
    expect(pointsBetween(A("bullseye"), 0, 1)).toBe(40);
    expect(pointsBetween(A("bullseye"), 1, 3)).toBe(400);
    expect(pointsBetween(A("bullseye"), 2, 2)).toBe(0);
  });
});
```

- [ ] **Step 2: Run** `cd api && npx vitest run src/lib/achievements/notice.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement** — `notice.ts`:

```ts
// api/src/lib/achievements/notice.ts — how loud a reached tier is announced on the site and what comes next (pure).
// Design: Doop Tg51hCVTgE «Очки — уведомление «задание выполнено»»; owner decisions 2026-12-14 in
// docs/superpowers/plans/2026-12-14-achievement-notices.md.
import { maxTier, type Achievement } from "./catalog";
import { medalOf, type Medal } from "./medal";

/** quiet = toast 6 s; shine = toast with a shine and the tier ladder, 8 s; moment = full-screen, closed by hand. */
export type NoticeLevel = "quiet" | "shine" | "moment";

export function noticeLevel(a: Achievement, tier: number): NoticeLevel {
  if (a.secret || a.rarity === "special") return "moment";
  // one step: the ring is gold, but it's a small thing — a quiet toast
  if (maxTier(a) === 1) return "quiet";
  const medal = medalOf(a, tier);
  return medal === "gold" ? "moment" : medal === "silver" ? "shine" : "quiet";
}

export type NextGoal = { medal: Medal; left: number | null; label: string | null; labelEn: string | null };

/** The next tier after `tier`: its medal and how much is left (or its label); null at the last tier. */
export function nextGoal(a: Achievement, tier: number, progress: number): NextGoal | null {
  const next = a.tiers[tier];
  if (!next) return null;
  return {
    medal: medalOf(a, tier + 1),
    left: next.label ? null : Math.max(next.threshold - progress, 1),
    label: next.label ?? null,
    labelEn: next.labelEn ?? null,
  };
}

/** Points of tiers from+1..to (a key that went up several tiers before it was shown). */
export const pointsBetween = (a: Achievement, from: number, to: number): number =>
  a.tiers.slice(from, to).reduce((s, t) => s + t.points, 0);
```

- [ ] **Step 4: Run** the test again — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements/notice.ts api/src/lib/achievements/notice.test.ts
git commit -m "achievements: notice level, next goal and points between tiers"
```

---

### Task 4: The backfill marks what it counts as seen

**Files:**
- Modify: `api/src/lib/achievements/backfill.ts`
- Test: `api/src/lib/achievements/backfill.test.ts`

- [ ] **Step 1: Failing test** — in `backfill.test.ts`, the `db()` helper's `$executeRaw` fixture: also record SQL that sets `seenTier`. Replace that fixture and the return value:

```ts
  const seen: unknown[][] = [];
  ...
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      const k = a.values.find((v) => typeof v === "string" && v.startsWith("ach:"));
      if (a.sql.includes("INSERT") && typeof k === "string") awards.push(k);
      if (a.sql.includes(`"seenTier" = "tier"`)) seen.push(a.values);
      return 1;
    },
  ...
  return { upserts, awards, seen, marked: () => marked };
```

and add to the «counts everything once» test:

```ts
    // past activity is never announced: everything counted now is already seen
    expect(r.seen).toEqual([["u1"]]);
```

and to «a banned user stays uncounted»: `expect(r.seen).toEqual([]);`

- [ ] **Step 2: Run** `cd api && npx vitest run src/lib/achievements/backfill.test.ts` — Expected: FAIL (`seen` is `[]`).

- [ ] **Step 3: Implement** — in `ensureAchievements`, right after `await applyUpdates(tx, userId, updates, now, rows);`:

```ts
    // what the first count finds is history, not news: the site announces only tiers reached after it
    await tx.$executeRaw`UPDATE "UserAchievement" SET "seenTier" = "tier" WHERE "userId" = ${userId}`;
```

- [ ] **Step 4: Run** the test — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/achievements/backfill.ts api/src/lib/achievements/backfill.test.ts
git commit -m "achievements: the first count marks its tiers as seen (no toasts for the past)"
```

---

### Task 5: Contracts and routes `GET /me/achievements/unseen`, `POST /me/achievements/seen`

**Files:**
- Modify: `api/src/contracts/achievements.ts`, `api/src/contracts/index.ts`
- Modify: `api/src/routes/me-achievements.ts`
- Test: `api/src/routes/me-achievements.test.ts`

- [ ] **Step 1: Contracts** — append to `contracts/achievements.ts`:

```ts
export const noticeLevelSchema = z.enum(["quiet", "shine", "moment"]);

export const unseenAchievementSchema = z.object({
  key: z.string(),
  tier: z.int().describe("The tier reached (the highest, when several were reached before it was shown)"),
  fromTier: z.int().describe("The tier announced before (seenTier)"),
  medal: achievementMedalSchema,
  level: noticeLevelSchema.describe("quiet toast 6 s / shine toast 8 s / full-screen moment"),
  points: z.int().describe("Points of tiers fromTier+1..tier"),
  done: z.string().describe("What was done (the tier's text), RU"),
  doneEn: z.string(),
  next: z.object({
    medal: achievementMedalSchema,
    left: z.int().nullable().describe("How much is left; null for labelled tiers"),
    label: z.string().nullable(),
    labelEn: z.string().nullable(),
  }).nullable().describe("The next tier; null at the last one"),
  holders: z.int().nullable().describe("Special ones: how many people have it (me included); null for the others"),
  tierAt: z.string().nullable(),
  achievement: achievementSchema.describe("The achievement with its texts (secret ones revealed: I earned it)"),
});

export const unseenAchievementsSchema = z.object({
  items: z.array(unseenAchievementSchema).max(20).describe("Oldest first"),
});

export const seenAchievementsBodySchema = z.object({
  items: z.array(z.object({ key: z.string().max(40), tier: z.int().min(1).max(10) })).min(1).max(50),
});

export const seenAchievementsSchema = z.object({ ok: z.literal(true) });
```

In `contracts/index.ts` add the four schemas to the import from `./achievements` and to the type map next to `MyAchievements`:

```ts
  NoticeLevel: noticeLevelSchema,
  UnseenAchievement: unseenAchievementSchema,
  UnseenAchievements: unseenAchievementsSchema,
  SeenAchievementsBody: seenAchievementsBodySchema,
  SeenAchievements: seenAchievementsSchema,
```

- [ ] **Step 2: Failing tests** — in `me-achievements.test.ts`, `call()` does GET only; add a body-capable variant next to it:

```ts
async function post(spec: FakeSpec, path: string, body: unknown) {
  resetUserCache();
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...spec });
  const res = await fetch(base + path, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
```

Then the tests (import `unseenAchievementsSchema` from `../contracts/achievements`):

```ts
describe("GET /me/achievements/unseen", () => {
  const row = (x: Record<string, unknown>) => ({ progress: 0, current: 0, seenTier: 0, tierAt: new Date("2026-12-14T10:00:00Z"), ...x });

  it("tiers above seenTier, oldest first, with texts, points, level and next goal; never runs the backfill", async () => {
    const r = await call({
      "userAchievement.findMany": [
        row({ key: "bullseye", progress: 50, tier: 2, seenTier: 0, tierAt: new Date("2026-12-14T11:00:00Z") }),
        row({ key: "first-word", progress: 1, tier: 1, seenTier: 0, tierAt: new Date("2026-12-14T09:00:00Z") }),
        row({ key: "sniper", progress: 3, tier: 1, seenTier: 1 }), // already shown
        row({ key: "goat", progress: 1, tier: 1 }), // not in the catalog
      ],
    }, "/me/achievements/unseen");
    expect(r.status).toBe(200);
    expect(bf.ensureAchievements).not.toHaveBeenCalled();
    const body = unseenAchievementsSchema.parse(r.body);
    expect(body.items.map((i) => i.key)).toEqual(["first-word", "bullseye"]);
    expect(body.items[0]).toMatchObject({ tier: 1, fromTier: 0, medal: "gold", level: "quiet", points: 10, done: "Первый комментарий", next: null, holders: null });
    expect(body.items[1]).toMatchObject({
      tier: 2, fromTier: 0, medal: "silver", level: "shine", points: 140, done: "50 угаданных исходов",
      next: { medal: "gold", left: 150, label: null, labelEn: null },
    });
  });

  it("special ones: a moment, the secret revealed, how many people have it", async () => {
    const r = await call({
      "userAchievement.findMany": [row({ key: "run-good", progress: 1, tier: 1 })],
      "userAchievement.count": 37,
    }, "/me/achievements/unseen");
    const body = unseenAchievementsSchema.parse(r.body);
    expect(body.items[0]).toMatchObject({ level: "moment", medal: "special", holders: 37, points: 200 });
    expect(body.items[0].achievement.title).toBe("Ран гуд");
  });

  it("a banned user gets nothing", async () => {
    resetUserCache();
    const r = await call({ "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } }, "/me/achievements/unseen");
    expect(r.body).toEqual({ items: [] });
  });
});

describe("POST /me/achievements/seen", () => {
  it("moves seenTier up, never down and never above the tier reached", async () => {
    const calls: unknown[] = [];
    const r = await post({ "userAchievement.updateMany": (a: unknown) => { calls.push(a); return { count: 1 }; } },
      "/me/achievements/seen", { items: [{ key: "bullseye", tier: 2 }] });
    expect(r).toEqual({ status: 200, body: { ok: true } });
    expect(calls).toEqual([{
      where: { userId: "u1", key: "bullseye", tier: { gte: 2 }, seenTier: { lt: 2 } },
      data: { seenTier: 2 },
    }]);
  });

  it("400 on a bad body", async () => {
    const r = await post({}, "/me/achievements/seen", { items: [] });
    expect(r.status).toBe(400);
  });
});
```

Note: the existing `call()` spreads `spec` after its default `user.upsert`, so the banned test's own `user.upsert` wins — keep that order.

- [ ] **Step 3: Run** `cd api && npx vitest run src/routes/me-achievements.test.ts` — Expected: FAIL (404s).

- [ ] **Step 4: Implement** — in `routes/me-achievements.ts` change the `medal` import to
`import { earnedIn, medalOf, pickShowcase } from "../lib/achievements/medal";` and add:

```ts
import { sendError } from "../lib/httpError";
import { seenAchievementsBodySchema } from "../contracts/achievements";
import { shownProgress } from "../lib/achievements/evaluate";
import { nextGoal, noticeLevel, pointsBetween } from "../lib/achievements/notice";
```

Then the routes, under the existing `GET /achievements`:

```ts
/** At most this many notices per poll: a long absence folds the rest into «ещё N» on the site anyway. */
const UNSEEN_MAX = 20;

// GET /me/achievements/unseen — tiers reached but not announced yet (seenTier < tier), oldest first. Polled by the site
// (every minute and after actions), so: one indexed read, no backfill (an uncounted user has no rows yet).
router.get("/achievements/unseen", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) { res.json({ items: [] }); return; }
  const userId = req.userId!;
  const rows = await prisma.userAchievement.findMany({
    where: { userId, tier: { gt: 0 } },
    select: { key: true, progress: true, current: true, tier: true, seenTier: true, tierAt: true },
  });
  const now = new Date();
  const fresh = rows
    .flatMap((r) => {
      const a = achievementByKey(r.key);
      return a && r.tier > r.seenTier ? [{ r, a }] : [];
    })
    .sort((x, y) => (x.r.tierAt?.getTime() ?? 0) - (y.r.tierAt?.getTime() ?? 0))
    .slice(0, UNSEEN_MAX);
  const items = await Promise.all(fresh.map(async ({ r, a }) => {
    const level = noticeLevel(a, r.tier);
    const holders = level === "moment" && a.rarity === "special"
      ? await prisma.userAchievement.count({ where: { key: a.key, tier: { gte: 1 } } })
      : null;
    const tier = a.tiers[r.tier - 1];
    return {
      key: a.key, tier: r.tier, fromTier: r.seenTier, medal: medalOf(a, r.tier), level,
      points: pointsBetween(a, r.seenTier, r.tier), done: tier.done, doneEn: tier.doneEn,
      next: nextGoal(a, r.tier, shownProgress(a.key, r, now)), holders,
      tierAt: r.tierAt?.toISOString() ?? null, achievement: achievementDto(a, true),
    };
  }));
  res.json({ items });
}));

// POST /me/achievements/seen {items: [{key, tier}]} — the site showed these. seenTier only goes up and never above the
// tier actually reached, so a forged body can't hide a future notice or mark one that doesn't exist.
router.post("/achievements/seen", asyncHandler(async (req: AuthRequest, res) => {
  const body = seenAchievementsBodySchema.safeParse(req.body);
  if (!body.success) { sendError(res, 400, "invalid_body", "items: 1–50 of {key, tier}"); return; }
  const userId = req.userId!;
  for (const { key, tier } of body.data.items) {
    await prisma.userAchievement.updateMany({
      where: { userId, key, tier: { gte: tier }, seenTier: { lt: tier } },
      data: { seenTier: tier },
    });
  }
  res.json({ ok: true });
}));
```

Update the file's header comment to list the three routes.

- [ ] **Step 5: Run** `cd api && npx vitest run src/routes/me-achievements.test.ts` — Expected: PASS.

- [ ] **Step 6: Contracts + full api check**

Run: `cd api && npm run contracts && npx vitest run && npx tsc --noEmit`
Expected: `web/src/types/contracts.d.ts` regenerated with `UnseenAchievements` etc.; all tests pass (including `contracts.test.ts`, which fails while the generated file is stale).

- [ ] **Step 7: Commit**

```bash
git add api/src/contracts api/src/routes/me-achievements.ts api/src/routes/me-achievements.test.ts web/src/types/contracts.d.ts
git commit -m "api: GET /me/achievements/unseen and POST /me/achievements/seen for the notices"
```

---

### Task 6: Web — types, unseen query, mark-seen mutation, bigger medals, card anchors

**Files:**
- Modify: `web/src/types/api.ts`
- Modify: `web/src/entities/achievement/api/queries.ts`, `web/src/entities/achievement/api/use-achievements.ts`, `web/src/entities/achievement/index.ts`
- Modify: `web/src/entities/achievement/ui/achievement-medal.tsx`
- Modify: `web/src/widgets/achievements/ui/achievement-card.tsx`

- [ ] **Step 1: Types** — in `web/src/types/api.ts`, add to the re-export list next to `MyAchievements`: `NoticeLevel, SeenAchievements, SeenAchievementsBody, UnseenAchievement, UnseenAchievements,` (keep the list sorted like its neighbours).

- [ ] **Step 2: Query** — append to `entities/achievement/api/queries.ts` (add `UnseenAchievements` to the type import):

```ts
/** A child of MY_ACHIEVEMENTS_KEY: every action that invalidates my achievements (bonus, comment, quest mark, quiz…)
 *  refetches it too, so a tier reached by my own action shows at once. Tiers reached by jobs (a market settled, the
 *  monthly ranking) arrive with the minute poll or when the tab gets focus. */
export const MY_UNSEEN_KEY = ["me", "achievements", "unseen"] as const;

export const unseenQuery = (token: string | undefined) =>
  queryOptions({
    queryKey: MY_UNSEEN_KEY,
    queryFn: () => apiFetchWithError<UnseenAchievements>("/me/achievements/unseen", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 0,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
```

- [ ] **Step 3: Hooks** — append to `use-achievements.ts` (imports: `useMutation` from `@tanstack/react-query`, `apiFetchWithError` from `@/lib/api`, types `SeenAchievements, SeenAchievementsBody` from `@/types/api`, `unseenQuery` from `./queries`):

```ts
/** Tiers reached but not announced yet; disabled for a guest. */
export const useUnseenAchievements = () => useQuery(unseenQuery(useAccessToken()));

/** Tell the API these were shown (POST /me/achievements/seen). No invalidation: the widget remembers what it showed. */
export const useMarkSeen = () => {
  const token = useAccessToken();
  return useMutation({
    mutationFn: (items: SeenAchievementsBody["items"]) =>
      apiFetchWithError<SeenAchievements>("/me/achievements/seen", token, { method: "POST", body: JSON.stringify({ items }) }),
  });
};
```

Export from `index.ts`: add `MY_UNSEEN_KEY` to the `./api/queries` line and `useMarkSeen, useUnseenAchievements` to the `./api/use-achievements` line.

- [ ] **Step 4: Medal sizes** — in `achievement-medal.tsx` widen `size` to `"sm" | "md" | "lg" | "xl"` and replace the two size ternaries:

```tsx
const OUTER = { sm: "size-[30px] p-0.5", md: "size-10 p-[3px]", lg: "size-14 p-1", xl: "size-[132px] p-[7px]" } as const;
const INNER = { sm: "size-4", md: "size-5", lg: "size-7", xl: "size-[66px]" } as const;
```

`size === "md" ? "size-10 p-[3px]" : "size-[30px] p-0.5"` → `OUTER[size]`; `size === "md" ? "size-5" : "size-4"` → `INNER[size]`. Update the prop comment: «sm 30 showcase, md 40 card, lg 56 toast, xl 132 moment».

- [ ] **Step 5: Card anchor** — in `achievement-card.tsx`, the root `<li` gets `id={item.key}` and `scroll-mt-24` in its class list (the toast links to `/achievements#<key>`; 24 = under the sticky header).

- [ ] **Step 6: Check** `cd web && npx tsc --noEmit && npx vitest run src/entities/achievement` — Expected: no errors, PASS.

- [ ] **Step 7: Commit**

```bash
git add web/src/types/api.ts web/src/entities/achievement web/src/widgets/achievements/ui/achievement-card.tsx
git commit -m "web: unseen achievements query, mark-seen, toast/moment medal sizes, card anchors"
```

---

### Task 7: Notice logic (pure): queue split and texts

**Files:**
- Create: `web/src/widgets/achievement-notices/lib/notice.ts`
- Test: `web/src/widgets/achievement-notices/lib/notice.test.ts`

- [ ] **Step 1: Failing test** — `notice.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import type { UnseenAchievement } from "@/types/api";
import { kicker, nextLine, noticeId, split } from "./notice";

const n = (x: Partial<UnseenAchievement>): UnseenAchievement => ({
  key: "bullseye", tier: 1, fromTier: 0, medal: "bronze", level: "quiet", points: 40, done: "10 угаданных исходов",
  doneEn: "10 correct predictions", next: { medal: "silver", left: 40, label: null, labelEn: null }, holders: null,
  tierAt: "2026-12-14T10:00:00.000Z",
  achievement: {
    key: "bullseye", number: 2, section: "PREDICTIONS", icon: "bullseye", rarity: "standard", secret: false, quest: false,
    soon: false, dailyCap: null, title: "В точку", titleEn: "Bullseye", description: "d", descriptionEn: "d",
    tiers: [10, 50, 200].map((threshold) => ({ threshold, points: 1, label: null, labelEn: null })),
  },
  ...x,
});

describe("split", () => {
  it("moments apart; toasts up to the free places; the rest folded with their points", () => {
    const fresh = [
      n({ key: "a", points: 10 }), n({ key: "b", level: "moment" }), n({ key: "c", level: "shine", points: 20 }),
      n({ key: "d", points: 30 }), n({ key: "e", points: 5 }),
    ];
    const r = split(fresh, 1);
    expect(r.moments.map(noticeId)).toEqual(["b:1"]);
    expect(r.toasts.map(noticeId)).toEqual(["a:1", "c:1"]);
    expect(r.folded).toEqual({ count: 2, points: 35 });
  });
  it("no free places: every toast is folded", () => {
    expect(split([n({})], 3)).toMatchObject({ toasts: [], folded: { count: 1, points: 40 } });
  });
});

describe("kicker", () => {
  it("secret, special, next tier, first of several, one-step", () => {
    expect(kicker(n({ achievement: { ...n({}).achievement, secret: true, rarity: "special" } }))).toEqual({ id: "secret" });
    expect(kicker(n({ achievement: { ...n({}).achievement, rarity: "special" } }))).toEqual({ id: "special" });
    expect(kicker(n({ tier: 2, medal: "silver" }))).toEqual({ id: "tier", medal: "silver" });
    expect(kicker(n({ tier: 1, medal: "bronze" }))).toEqual({ id: "first", medal: "bronze" });
    const single = n({ medal: "gold", achievement: { ...n({}).achievement, tiers: [{ threshold: 1, points: 10, label: null, labelEn: null }] } });
    expect(kicker(single)).toEqual({ id: "single" });
  });
});

describe("nextLine", () => {
  it("count to the next medal, the label, or nothing", () => {
    expect(nextLine(n({}))).toEqual({ id: "nextSilver", n: 40 });
    expect(nextLine(n({ next: { medal: "gold", left: 150, label: null, labelEn: null } }))).toEqual({ id: "nextGold", n: 150 });
    expect(nextLine(n({ next: { medal: "special", left: null, label: "топ-10", labelEn: "top 10" } }))).toEqual({ id: "nextLabel", label: "топ-10", labelEn: "top 10" });
    expect(nextLine(n({ next: null }))).toBeNull();
  });
});
```

- [ ] **Step 2: Run** `cd web && npx vitest run src/widgets/achievement-notices` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement** — `notice.ts`:

```ts
// web/src/widgets/achievement-notices/lib/notice.ts — what the notices show (pure). Design: Doop Tg51hCVTgE;
// plan docs/superpowers/plans/2026-12-14-achievement-notices.md.
import type { AchievementMedal, UnseenAchievement } from "@/types/api";

export type Notice = UnseenAchievement;

/** One notice = one key at one tier. */
export const noticeId = (n: Pick<Notice, "key" | "tier">): string => `${n.key}:${n.tier}`;

/** Toast lifetime by level (moments close by hand). */
export const TOAST_MS = { quiet: 6000, shine: 8000 } as const;

/** Toasts at once: the front one + two peeking under it; more are folded into «ещё N». */
export const MAX_TOASTS = 3;

export type Split = { moments: Notice[]; toasts: Notice[]; folded: { count: number; points: number } };

/** `queued` = toasts already waiting or on screen. */
export function split(fresh: Notice[], queued: number): Split {
  const moments = fresh.filter((n) => n.level === "moment");
  const rest = fresh.filter((n) => n.level !== "moment");
  const free = Math.max(MAX_TOASTS - queued, 0);
  const toasts = rest.slice(0, free);
  const over = rest.slice(free);
  return { moments, toasts, folded: { count: over.length, points: over.reduce((s, n) => s + n.points, 0) } };
}

/** The small caps line above the title (messages achievements.notice.kicker.*). */
export type Kicker = { id: "secret" | "special" | "single" } | { id: "tier" | "first"; medal: AchievementMedal };

export function kicker(n: Notice): Kicker {
  if (n.achievement.secret) return { id: "secret" };
  if (n.achievement.rarity === "special") return { id: "special" };
  if (n.achievement.tiers.length === 1) return { id: "single" };
  return n.tier > 1 ? { id: "tier", medal: n.medal } : { id: "first", medal: n.medal };
}

/** «До золота — 150» (messages achievements.notice.next*). */
export type NextLine = { id: "nextSilver" | "nextGold"; n: number } | { id: "nextLabel"; label: string; labelEn: string | null };

export function nextLine(n: Notice): NextLine | null {
  const next = n.next;
  if (!next) return null;
  if (next.label) return { id: "nextLabel", label: next.label, labelEn: next.labelEn };
  if (next.left === null) return null;
  return { id: next.medal === "gold" ? "nextGold" : "nextSilver", n: next.left };
}

/** The tier ladder of the shine toast: one pip per tier, lit up to the reached one. */
export const ladder = (n: Notice): AchievementMedal[] =>
  n.achievement.tiers.map((_, i) => {
    if (i >= n.tier) return "locked";
    const left = n.achievement.tiers.length - (i + 1);
    return left <= 0 ? "gold" : left === 1 ? "silver" : "bronze";
  });
```

- [ ] **Step 4: Run** the test — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/widgets/achievement-notices/lib
git commit -m "web: achievement notices — queue split, kicker and next-goal lines"
```

---

### Task 8: Texts (RU/EN)

**Files:**
- Modify: `web/messages/ru.json`, `web/messages/en.json` (inside `"achievements"`)

- [ ] **Step 1:** Add `"notice"` to `achievements` in `ru.json`:

```json
"notice": {
  "region": "Уведомления об ачивках",
  "kicker": {
    "secret": "Секретная ачивка открыта",
    "special": "Особая ачивка",
    "single": "Ачивка получена",
    "first": "Ачивка · {medal}",
    "tier": "Новый уровень · {medal}"
  },
  "nextSilver": "До серебра — {n}",
  "nextGold": "До золота — {n}",
  "nextLabel": "Дальше — {label}",
  "holders": "Такая есть у {n, plural, one {# человека} few {# человек} many {# человек} other {# человека}}",
  "toAccount": "на счёт",
  "all": "Все ачивки",
  "see": "Смотреть ачивки",
  "close": "Закрыть",
  "more": "+ ещё {n, plural, one {# ачивка} few {# ачивки} many {# ачивок} other {# ачивки}} · всего +{points}"
}
```

and to `en.json`:

```json
"notice": {
  "region": "Achievement notifications",
  "kicker": {
    "secret": "Secret achievement unlocked",
    "special": "Special achievement",
    "single": "Achievement unlocked",
    "first": "Achievement · {medal}",
    "tier": "New tier · {medal}"
  },
  "nextSilver": "{n} more to silver",
  "nextGold": "{n} more to gold",
  "nextLabel": "Next: {label}",
  "holders": "{n, plural, one {# person has} other {# people have}} it",
  "toAccount": "added",
  "all": "All achievements",
  "see": "See achievements",
  "close": "Close",
  "more": "+ {n, plural, one {# more achievement} other {# more achievements}} · +{points} total"
}
```

`{medal}` is filled with the existing `achievements.medal.<medal>` text (бронза / серебро / золото).

- [ ] **Step 2: Check** `cd web && npx vitest run` (the messages parity test, if any, must pass) — Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add web/messages
git commit -m "web: achievement notice texts RU/EN"
```

---

### Task 9: Keyframes and the «не мешаем» hold

**Files:**
- Modify: `web/src/app/globals.css` (next to the existing `@media (prefers-reduced-motion…)` line)
- Create: `web/src/widgets/achievement-notices/model/use-hold.ts`

- [ ] **Step 1: Keyframes** — add to `globals.css`:

```css
/* achievement notices (widgets/achievement-notices, design Tg51hCVTgE) */
@keyframes notice-timer { from { transform: scaleX(1); } to { transform: scaleX(0); } }
@keyframes notice-pop { 0% { transform: scale(.6); opacity: 0; } 60% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(1); } }
@keyframes notice-sweep { 0% { transform: translateX(-120%) skewX(-20deg); } 60%, 100% { transform: translateX(320%) skewX(-20deg); } }
@keyframes notice-spin { to { transform: rotate(360deg); } }
@keyframes notice-in { from { opacity: 0; transform: translateY(var(--notice-from, 12px)); } to { opacity: 1; transform: none; } }
@keyframes chip-glow { 0% { box-shadow: 0 0 0 0 var(--color-live); } 35% { box-shadow: 0 0 0 3px var(--color-live); } 100% { box-shadow: 0 0 0 0 transparent; } }
```

The timer bar keeps its animation even with reduced motion (it is the toast's clock: `onAnimationEnd` closes it); pop/sweep/spin/in/glow are used only through `motion-safe:` classes.

- [ ] **Step 2: Hold hook** — `use-hold.ts`:

```ts
"use client";
// web/src/widgets/achievement-notices/model/use-hold.ts — «Не мешаем» (design Tg51hCVTgE): while a dialog, popover or
// sheet is open (a stake, the quiz, the ☰ menu, a post) or something is fullscreen (a stream), new notices wait and the
// toasts on screen pause. Our own moment carries data-achievement-notice and doesn't count.
import { useEffect, useState } from "react";

const busy = (): boolean =>
  !!document.fullscreenElement || !!document.querySelector('[role="dialog"]:not([data-achievement-notice])');

export const useHold = (): boolean => {
  // true until the first check: nothing pops up before the page has settled
  const [hold, setHold] = useState(true);
  useEffect(() => {
    const tick = () => setHold(busy());
    tick();
    const id = window.setInterval(tick, 1000);
    document.addEventListener("fullscreenchange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("fullscreenchange", tick);
    };
  }, []);
  return hold;
};
```

- [ ] **Step 3: Commit**

```bash
git add web/src/app/globals.css web/src/widgets/achievement-notices/model
git commit -m "web: notice keyframes and the hold while a dialog or fullscreen is open"
```

---

### Task 10: Toast and stack (desktop bottom-right, mobile banner under the header)

**Files:**
- Create: `web/src/widgets/achievement-notices/ui/notice-toast.tsx`
- Create: `web/src/widgets/achievement-notices/ui/notice-stack.tsx`

- [ ] **Step 1: Toast** — `notice-toast.tsx`:

```tsx
"use client";
// web/src/widgets/achievement-notices/ui/notice-toast.tsx — one toast (design Tg51hCVTgE blocks 1, 2, 5): quiet 6 s,
// shine 8 s with the sweep and the tier ladder. The bar at the bottom is the clock: paused on hover / while held.
// Phones: swipe up closes. The title (quiet) or «Все ачивки» (shine) is a stretched link to the card.
import { useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { AchievementMedal } from "@/entities/achievement";
import { Coin } from "@/entities/points";
import { kicker, ladder, nextLine, TOAST_MS, type Notice } from "../lib/notice";

const PIP: Record<string, string> = { bronze: "bg-[#C98A55]", silver: "bg-[#E8EEF5]", gold: "bg-[#F7D774]", locked: "bg-surface" };
const KICKER_COLOR: Record<string, string> = { silver: "text-[#E8EEF5]", gold: "text-[#F7D774]" };

export type NoticeToastProps = { notice: Notice; paused: boolean; onDone: () => void };

export const NoticeToast = ({ notice: n, paused, onDone }: NoticeToastProps) => {
  const t = useTranslations("achievements");
  const en = useLocale() === "en";
  const format = useFormatter();
  const [hover, setHover] = useState(false);
  const startY = useRef<number | null>(null);
  const shine = n.level === "shine";
  const k = kicker(n);
  const next = nextLine(n);
  const title = (en ? n.achievement.titleEn : n.achievement.title) ?? "";
  const line = [en ? n.doneEn : n.done, next && (next.id === "nextLabel"
    ? t("notice.nextLabel", { label: (en ? next.labelEn : null) ?? next.label })
    : t(`notice.${next.id}`, { n: formatNumber(format, next.n) }))].filter(Boolean).join(". ");
  const href = `/achievements#${n.key}`;

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onPointerDown={(e) => { startY.current = e.clientY; }}
      onPointerUp={(e) => {
        if (startY.current !== null && e.clientY - startY.current < -30) onDone();
        startY.current = null;
      }}
      className={cn(
        "relative flex w-full items-start gap-3.5 overflow-hidden rounded-2xl border border-ink/12 bg-surface-2 py-3.5 pr-4 pl-3.5 shadow-[0_18px_50px_rgba(0,0,0,.55)] md:w-[400px]",
        "motion-safe:animate-[notice-in_.25s_ease-out]",
        shine && "border-[#E8EEF5]/35 motion-safe:after:absolute motion-safe:after:inset-y-0 motion-safe:after:left-0 motion-safe:after:w-[30%] motion-safe:after:animate-[notice-sweep_2.6s_ease-in-out_infinite] motion-safe:after:bg-linear-to-r motion-safe:after:from-transparent motion-safe:after:via-white/14 motion-safe:after:to-transparent",
      )}
    >
      <AchievementMedal icon={n.achievement.icon} medal={n.medal} size="lg" className="motion-safe:animate-[notice-pop_.6s_cubic-bezier(.2,.9,.3,1.2)_both]" />
      <div className="min-w-0 flex-1">
        <span className={cn("text-[11px] font-semibold tracking-[.12em] uppercase text-brand", "medal" in k && KICKER_COLOR[k.medal])}>
          {"medal" in k ? t(`notice.kicker.${k.id}`, { medal: t(`medal.${k.medal}`) }) : t(`notice.kicker.${k.id}`)}
        </span>
        {shine ? (
          <b className="mt-0.5 block font-display text-[15px] font-semibold">{title}</b>
        ) : (
          <Link href={href} className={cn("mt-0.5 block font-display text-[15px] font-semibold after:absolute after:inset-0", FOCUS_RING)}>{title}</Link>
        )}
        <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{line}</p>
        {shine && (
          <>
            <div aria-hidden className="mt-2 flex gap-1">
              {ladder(n).map((m, i) => <i key={i} className={cn("h-[5px] w-[22px] rounded-full", PIP[m])} />)}
            </div>
            <Link href={href} className={cn("mt-3 inline-flex h-[30px] items-center rounded-full border border-ink/14 bg-surface px-3 text-xs font-semibold after:absolute after:inset-0", FOCUS_RING)}>
              {t("notice.all")}
            </Link>
          </>
        )}
      </div>
      <span className="flex shrink-0 items-center gap-1.5 font-display text-[15px] font-bold text-live num">
        <Coin />+{formatNumber(format, n.points)}
      </span>
      <button
        type="button"
        onClick={onDone}
        aria-label={t("notice.close")}
        className={cn("absolute top-1.5 right-2 z-10 cursor-pointer text-[15px] leading-none text-muted-foreground hover:text-foreground", FOCUS_RING)}
      >
        ×
      </button>
      <span
        aria-hidden
        onAnimationEnd={onDone}
        className="absolute bottom-0 left-0 h-[3px] w-full origin-left bg-linear-to-r from-brand to-live"
        style={{
          animation: `notice-timer ${TOAST_MS[shine ? "shine" : "quiet"]}ms linear forwards`,
          animationPlayState: paused || hover ? "paused" : "running",
        }}
      />
    </div>
  );
};
```

(If `formatNumber` or `font-display` / `num` / `text-live` differ in this repo, use what `points-chip.tsx` and `achievement-card.tsx` use — both are already on these.)

- [ ] **Step 2: Stack** — `notice-stack.tsx`:

```tsx
"use client";
// web/src/widgets/achievement-notices/ui/notice-stack.tsx — the toast queue (design Tg51hCVTgE block 3): the front toast,
// up to two peeking under it, and «+ ещё N · всего +X» when more came at once. Desktop: bottom-right, clear of the
// header and the chip; phones: a banner under the header (the tab bar and the thumb are at the bottom).
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import { NoticeToast } from "./notice-toast";
import { noticeId, type Notice } from "../lib/notice";

export type NoticeStackProps = {
  toasts: Notice[];
  folded: { count: number; points: number };
  paused: boolean;
  onDone: () => void;
};

export const NoticeStack = ({ toasts, folded, paused, onDone }: NoticeStackProps) => {
  const t = useTranslations("achievements.notice");
  const format = useFormatter();
  const [front, ...behind] = toasts;
  const more = behind.length + folded.count;
  const total = toasts.reduce((s, n) => s + n.points, 0) + folded.points;
  return (
    <section
      aria-label={t("region")}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+3.5rem+0.5rem)] z-[55] md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:w-[400px]"
    >
      {front && (
        <div className="pointer-events-auto relative">
          {/* the next ones peek from under the front toast */}
          {behind.slice(0, 2).reverse().map((n, i, arr) => (
            <div
              key={noticeId(n)}
              aria-hidden
              className="absolute inset-x-0 -bottom-2 h-full rounded-2xl border border-ink/12 bg-surface-2"
              style={{ transform: `translateY(${(arr.length - i) * 6}px) scale(${1 - (arr.length - i) * 0.02})`, opacity: 1 - (arr.length - i) * 0.25 }}
            />
          ))}
          <NoticeToast key={noticeId(front)} notice={front} paused={paused} onDone={onDone} />
          {more > 0 && (
            <div className="mt-3 flex justify-end">
              <Link href="/achievements" className="text-xs font-semibold text-brand">
                {t("more", { n: more, points: formatNumber(format, total) })}
              </Link>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
```

- [ ] **Step 3: Check** `cd web && npx tsc --noEmit && npm run lint` — Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add web/src/widgets/achievement-notices/ui/notice-toast.tsx web/src/widgets/achievement-notices/ui/notice-stack.tsx
git commit -m "web: achievement toasts — quiet, shine, stack and the mobile banner"
```

---

### Task 11: The full-screen moment

**Files:**
- Create: `web/src/widgets/achievement-notices/ui/notice-moment.tsx`

- [ ] **Step 1: Implement**:

```tsx
"use client";
// web/src/widgets/achievement-notices/ui/notice-moment.tsx — gold, special and secret ones (design Tg51hCVTgE block 4):
// a centred window with rays and confetti, closed only by hand. Owner 2026-12-14: no «Поставить на витрину», no
// «Поделиться» — one button to the achievements page.
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { AchievementMedal } from "@/entities/achievement";
import { Coin } from "@/entities/points";
import { kicker, type Notice } from "../lib/notice";

const CONFETTI = (
  <svg width="300" height="170" viewBox="0 0 300 170" aria-hidden className="absolute top-0 left-1/2 -ml-[150px]">
    <g fill="#F7D774"><circle cx="40" cy="40" r="3" /><circle cx="262" cy="30" r="2.5" /><circle cx="28" cy="120" r="2" /><circle cx="276" cy="130" r="3" /></g>
    <g fill="#FF3D8B"><rect x="64" y="18" width="6" height="6" rx="1" transform="rotate(20 67 21)" /><rect x="236" y="96" width="5" height="5" rx="1" transform="rotate(40 238 98)" /></g>
    <g fill="#A675FF"><rect x="250" y="62" width="6" height="6" rx="1" transform="rotate(15 253 65)" /><rect x="50" y="84" width="5" height="5" rx="1" transform="rotate(50 52 86)" /></g>
  </svg>
);

export type NoticeMomentProps = { notice: Notice | undefined; onClose: () => void };

export const NoticeMoment = ({ notice: n, onClose }: NoticeMomentProps) => {
  const t = useTranslations("achievements");
  const en = useLocale() === "en";
  const format = useFormatter();
  const k = n ? kicker(n) : null;
  return (
    <Dialog open={!!n} onOpenChange={(open) => { if (!open) onClose(); }}>
      {n && k && (
        <DialogContent
          data-achievement-notice
          closeLabel={t("notice.close")}
          className="w-[min(440px,calc(100%-2rem))] overflow-hidden border-[#F7D774]/35 px-9 pt-9 pb-7 text-center shadow-[0_30px_90px_rgba(0,0,0,.6),0_0_80px_rgba(247,215,116,.14)]"
        >
          <div className="relative grid h-[170px] place-items-center">
            <div
              aria-hidden
              className="absolute top-1/2 left-1/2 -mt-[210px] -ml-[210px] size-[420px] rounded-full motion-safe:animate-[notice-spin_24s_linear_infinite]"
              style={{
                background: "repeating-conic-gradient(from 0deg, rgb(247 215 116 / .22) 0 6deg, transparent 6deg 18deg)",
                mask: "radial-gradient(circle, #000 20%, transparent 68%)",
              }}
            />
            <AchievementMedal
              icon={n.achievement.icon}
              medal={n.medal}
              size="xl"
              className="relative shadow-[0_0_50px_rgba(255,61,139,.45)] motion-safe:animate-[notice-pop_.6s_cubic-bezier(.2,.9,.3,1.2)_both]"
            />
            {CONFETTI}
          </div>
          <p className="mt-3.5 text-[11px] font-semibold tracking-[.16em] text-[#F7D774] uppercase">
            {"medal" in k ? t(`notice.kicker.${k.id}`, { medal: t(`medal.${k.medal}`) }) : t(`notice.kicker.${k.id}`)}
          </p>
          <DialogTitle className="mt-2 font-display text-3xl">{(en ? n.achievement.titleEn : n.achievement.title) ?? ""}</DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-normal text-muted-foreground">
            {en ? n.doneEn : n.done}
            {n.holders !== null && <>. {t("notice.holders", { n: n.holders })}.</>}
          </DialogDescription>
          <div className="mt-4.5 inline-flex items-center gap-2 rounded-full bg-surface-2 px-4 py-2">
            <Coin />
            <span className="font-display text-xl font-bold text-live num">+{formatNumber(format, n.points)}</span>
            <span className="text-[13px] text-muted-foreground">{t("notice.toAccount")}</span>
          </div>
          <div className="mt-5.5 flex justify-center">
            <Link
              href={`/achievements#${n.key}`}
              onClick={onClose}
              className={cn("inline-flex h-10 items-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground", FOCUS_RING)}
            >
              {t("notice.see")}
            </Link>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
};
```

Check `DialogContent` passes unknown props to the base-ui `Popup` (it spreads `...props`) so `data-achievement-notice` lands on the element with `role="dialog"` — the hold selector needs it there. If it doesn't, wrap the selector: `[role="dialog"]:not(:has([data-achievement-notice]))`.

- [ ] **Step 2: Check** `cd web && npx tsc --noEmit && npm run lint` — Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add web/src/widgets/achievement-notices/ui/notice-moment.tsx
git commit -m "web: the full-screen moment for gold, special and secret achievements"
```

---

### Task 12: The widget, the chip glow, mounting

**Files:**
- Create: `web/src/widgets/achievement-notices/ui/achievement-notices.tsx`, `web/src/widgets/achievement-notices/index.ts`
- Modify: `web/src/widgets/points-chip/ui/points-chip.tsx`
- Modify: `web/src/app/[locale]/layout.tsx`

- [ ] **Step 1: Widget** — `achievement-notices.tsx`:

```tsx
"use client";
// web/src/widgets/achievement-notices/ui/achievement-notices.tsx — announces reached achievement tiers (design
// Tg51hCVTgE): polls GET /me/achievements/unseen, sends moments to the full-screen window and the rest to the toast
// stack, marks what it shows as seen (POST /me/achievements/seen) and refreshes the points. Nothing new while held
// (use-hold.ts). Mounted once in the layout; renders nothing for a guest.
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useMarkSeen, useUnseenAchievements } from "@/entities/achievement";
import { MY_POINTS_HISTORY_KEY, MY_POINTS_KEY } from "@/entities/points";
import { noticeId, split, type Notice } from "../lib/notice";
import { useHold } from "../model/use-hold";
import { NoticeMoment } from "./notice-moment";
import { NoticeStack } from "./notice-stack";

const NO_FOLD = { count: 0, points: 0 };

export const AchievementNotices = () => {
  const { data } = useUnseenAchievements();
  const { mutate: markSeen } = useMarkSeen();
  const qc = useQueryClient();
  const hold = useHold();
  const shown = useRef(new Set<string>());
  const [toasts, setToasts] = useState<Notice[]>([]);
  const [folded, setFolded] = useState(NO_FOLD);
  const [moments, setMoments] = useState<Notice[]>([]);

  useEffect(() => {
    if (!data || hold) return;
    const fresh = data.items.filter((n) => !shown.current.has(noticeId(n)));
    if (!fresh.length) return;
    for (const n of fresh) shown.current.add(noticeId(n));
    const s = split(fresh, toasts.length);
    if (s.moments.length) setMoments((m) => [...m, ...s.moments]);
    if (s.toasts.length) setToasts((q) => [...q, ...s.toasts]);
    if (s.folded.count) setFolded((f) => ({ count: f.count + s.folded.count, points: f.points + s.folded.points }));
    markSeen(fresh.map((n) => ({ key: n.key, tier: n.tier })));
    // points from a tier reached by a job (a settled market) aren't in the chip yet
    void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
    void qc.invalidateQueries({ queryKey: MY_POINTS_HISTORY_KEY });
  }, [data, hold, toasts.length, markSeen, qc]);

  const nextToast = () =>
    setToasts((q) => {
      const rest = q.slice(1);
      if (!rest.length) setFolded(NO_FOLD);
      return rest;
    });

  return (
    <>
      <NoticeStack toasts={toasts} folded={folded} paused={hold || moments.length > 0} onDone={nextToast} />
      <NoticeMoment notice={moments[0]} onClose={() => setMoments((m) => m.slice(1))} />
    </>
  );
};
```

`index.ts`:

```ts
// web/src/widgets/achievement-notices/index.ts — achievement tier notices (toasts + full-screen moment). Import from here only.
export { AchievementNotices } from "./ui/achievement-notices";
```

- [ ] **Step 2: Mount** — in `web/src/app/[locale]/layout.tsx` import `{ AchievementNotices } from "@/widgets/achievement-notices"` and render `<AchievementNotices />` right after `<MobileTabBar />` inside `<Providers>`.

- [ ] **Step 3: Chip glow** — in `points-chip.tsx`, after `const { data } = useMyPoints();`:

```tsx
  // the balance went up (a bonus, an achievement): the chip glows once (design Tg51hCVTgE note 1)
  const [glow, setGlow] = useState(0);
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (data === undefined) return;
    if (prev.current !== null && data.points > prev.current) setGlow((g) => g + 1);
    prev.current = data.points;
  }, [data]);
```

(add `useEffect` to the `react` import; hooks stay above the `if (!session || !data) return null;` line). In `chipClass` add `glow > 0 && "motion-safe:animate-[chip-glow_1.2s_ease-out]"`, and give the chip `<div ref={chipRef} …>` (and the `!popover` `<div>`) `key={glow}` so the animation restarts on each rise.

- [ ] **Step 4: Check** `cd web && npx tsc --noEmit && npm run lint && npx vitest run` — Expected: no errors, PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/widgets/achievement-notices web/src/widgets/points-chip/ui/points-chip.tsx "web/src/app/[locale]/layout.tsx"
git commit -m "web: mount achievement notices; the points chip glows when the balance goes up"
```

---

### Task 13: Try it in the browser

- [ ] **Step 1:** Run the local stack (api `npm run dev`, web `npm run dev`, dev postgres). Sign in, open any page.
- [ ] **Step 2:** Replay notices from the local db (psql on the dev db): `UPDATE "UserAchievement" SET "seenTier" = 0 WHERE "userId" = '<my id>' AND key IN ('first-word','bullseye');` then focus the tab. Expected: quiet toast for «Первое слово», bullseye as quiet/shine by its tier, bottom-right on desktop; the chip glows if the balance changed.
- [ ] **Step 3:** For a moment: give yourself a secret one locally — `INSERT INTO "UserAchievement" ("userId","key","progress","tier","tierAt","updatedAt") VALUES ('<my id>','run-good',1,1,now(),now()) ON CONFLICT ("userId","key") DO UPDATE SET "tier"=1,"seenTier"=0,"tierAt"=now();` Expected: the full-screen window with «Такая есть у N человек»; toasts wait until it is closed.
- [ ] **Step 4:** Reset 5+ rows at once — Expected: one front toast, two peeking, «+ ещё N ачивок · всего +X».
- [ ] **Step 5:** Open the stake dialog or the ☰ menu, then reset a row — Expected: nothing shows until it closes. Phone width 390 — Expected: banner under the header; swipe up closes it. Reload after a toast — Expected: it doesn't come back.
- [ ] **Step 6:** EN locale (`/en/...`) — texts in English.
- [ ] **Step 7:** Fix what is off, commit, then superpowers:finishing-a-development-branch (PR; the owner reviews the 45 «за что» texts in it).

---

## Self-review notes

- Frame coverage: blocks 1–5 and «Когда какой» / «Не мешаем» / «Не был на сайте» / «Прогресс не шумит» (only reached tiers make a notice) / «Тексты» — Tasks 2–12. Block 6 (bell) and the Telegram line — out of scope, listed above.
- Names used across tasks: `seenTier`, `noticeLevel`, `nextGoal`, `pointsBetween`, `MY_UNSEEN_KEY`, `useUnseenAchievements`, `useMarkSeen`, `noticeId`, `split`, `kicker`, `nextLine`, `ladder`, `TOAST_MS`, `MAX_TOASTS`, `useHold`.
