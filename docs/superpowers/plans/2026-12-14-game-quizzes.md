# Квизы по играм (Омаха, шорт-дек, разз) — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** три новых квиза («Кто выиграл?» в Омахе и шорт-деке, «Чья рука ниже?» в раззе), хаб квизов и рабочая ачивка «Микс-игрок».

**Architecture:** холдемский квиз (`api/src/lib/learn/quiz.ts`) становится общим движком над «определением игры»
(`QuizGameDef`: пул раздач + функция оценки). У каждой игры свой оценщик (`omaha.ts`, `short-deck.ts` через правила
`hands.ts`, `razz.ts`) и свой ручной пул. API получает параметр `game` (без него — холдем, как раньше). Web: хаб
`/learn/quiz`, квизы на `/learn/quiz/[game]`, общий каркас прохождения и стол по игре.

**Tech Stack:** Express 5, Prisma 7, zod-контракты (`npm run contracts` → `web/src/types/contracts.d.ts`), vitest;
Next.js 16 App Router, next-intl, TanStack Query, Tailwind v4, base-ui.

**Spec:** `docs/superpowers/specs/2026-12-14-game-quizzes-design.md`. Отступление от спецификации: `hands.ts`
получает необязательный параметр правил (порядок категорий, младший стрит) — поведение холдема не меняется, его
тесты это охраняют.

**Макеты:** Doop «PokerLife — Redesign» (`xokAQoqFkI`): «Обучение — квиз: вопрос / ответ с разбором / итог»
(desktop + mobile), компоненты QuizOption, QuizProgress. Отдельных макетов под игры нет — столы Омахи и разза
строим в том же стиле (PlayingCard, PokerTable, цвета и отступы текущего квиза).

---

## Правила работы

- Рабочая копия `/Users/aleks/Documents/PokerLife` всегда на `main` (по ней ходят запуски редакции). Вся работа — в
  worktree `/Users/aleks/Documents/PokerLife-quizzes`, ветка `feat/game-quizzes`.
- Не трогать `.env*` (можно скопировать `../PokerLife/api/.env` в worktree), не гонять миграции против прода
  (миграций в плане нет).
- Каждый коммит заканчивается пустой строкой и `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Файлы
  добавлять по имени.
- После изменения контрактов: `cd api && npm run contracts` (иначе `contracts.test.ts` падает).
- Проверки в конце каждой задачи: api — `npx vitest run <файл>`; в конце фазы — `npx vitest run && npx tsc --noEmit`;
  web — `npx vitest run && npx tsc --noEmit && npm run lint`.

## Файлы

**API (`api/src/lib/learn/`)**
- Modify `hands.ts` — `HandRules`, `HOLDEM_RULES`, `SHORT_DECK_RULES`; `rank5/compareHands/bestHand/explainTie`
  принимают правила (по умолчанию холдем).
- Create `omaha.ts` — `omahaBest(hole, board)`.
- Create `razz.ts` — `LowHand`, `razzBest(cards)`, `compareLow(a, b)`.
- Create `quiz-games.ts` — `QuizGame`, `QUIZ_GAMES`, `QuizGameDef`, `GAMES` (оценка каждой игры).
- Modify `quiz.ts` — движок над `QuizGameDef`: `pickQuiz(rnd, game)`, `verifyQuiz(answers, game)`,
  `parseDealId(id, game)`, `toDto(d, game)`; холдемские сигнатуры по умолчанию сохраняются.
- Modify `quiz-deals.ts` — тип `QuizDealSource` допускает 0/5 карт стола и 2/4/7 карт на руке.
- Create `quiz-deals-omaha.ts`, `quiz-deals-short-deck.ts`, `quiz-deals-razz.ts` — пулы.
- Create `quiz-keys.ts` — ключи журнала очков `quizKey(game, userId)`, `gameOfQuizKey(key, userId)`.
- Tests: `hands.test.ts` (+правила), `omaha.test.ts`, `razz.test.ts`, `quiz.test.ts` (холдем как есть),
  `quiz-omaha.test.ts`, `quiz-short-deck.test.ts`, `quiz-razz.test.ts`, `quiz-keys.test.ts`.

**API (прочее)**
- Modify `api/src/contracts/learn.ts` — категория `low`, причина `{kind:"low"}`, `game` в ответе и теле,
  `myQuizzesSchema`.
- Modify `api/src/routes/learn.ts` — `GET /learn/quiz?game=`.
- Modify `api/src/routes/me.ts` — `POST /me/quiz` с `game`, `GET /me/quizzes`.
- Modify `api/src/lib/achievements/catalog.ts` (снять `soon` с «Микс-игрока»), `counters.ts` (`countMixPlayer`),
  `on-daily.ts` (`onQuizPassed` с `game`), `backfill.ts` (+«Микс-игрок»).

**Web**
- Modify `web/src/hooks/use-quiz.ts` — `game` в запросах; `useMyQuizzes`.
- Modify `web/src/lib/learn/quiz-state.ts` — отложенный прогон гостя и лучший результат по игре.
- Modify `web/src/components/learn/quiz-claim.tsx` — отправка с `game`.
- Modify `web/src/lib/learn/quiz-reason.ts` — причина `low`.
- Split `web/src/app/[locale]/learn/quiz/quiz-view.tsx` (остаётся в этой папке): `quiz-view.tsx` (каркас, принимает
  `game`), новые `deal-table.tsx` (стол по игре) и `razz-rows.tsx`.
- Create `web/src/app/[locale]/learn/quiz/[game]/page.tsx`; Modify `web/src/app/[locale]/learn/quiz/page.tsx` → хаб.
- Create `web/src/lib/learn/quiz-games.ts` — список игр, слаги, ссылки на правила.
- Modify `web/src/content/learn/types.ts` (`quizBanner.href`), `components/learn/blocks.tsx`, контент Омахи,
  шорт-дека, разза (ru + en).
- Modify `web/src/lib/sitemap.ts` (+4 адреса), `web/messages/ru.json`, `web/messages/en.json`.

---

## Фаза 0 — рабочее место

### Task 0: worktree, спецификация и план в ветке

- [ ] **Step 1:** создать worktree и поставить зависимости

```bash
cd /Users/aleks/Documents/PokerLife
git worktree add ../PokerLife-quizzes -b feat/game-quizzes main
cp docs/superpowers/specs/2026-12-14-game-quizzes-design.md ../PokerLife-quizzes/docs/superpowers/specs/
cp docs/superpowers/plans/2026-12-14-game-quizzes.md ../PokerLife-quizzes/docs/superpowers/plans/
cp api/.env ../PokerLife-quizzes/api/.env
cd ../PokerLife-quizzes/api && npm ci && npx prisma generate && cd ../web && npm ci
```

- [ ] **Step 2:** убедиться, что база зелёная: `cd api && npx vitest run` и `cd web && npx vitest run` — всё PASS.
- [ ] **Step 3:** коммит документов

```bash
git add docs/superpowers/specs/2026-12-14-game-quizzes-design.md docs/superpowers/plans/2026-12-14-game-quizzes.md
git commit -m "docs: game quizzes — spec and plan

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Удалить неотслеживаемые копии этих двух файлов из основной рабочей копии (`/Users/aleks/Documents/PokerLife`)
после коммита — они живут в ветке.

---

## Фаза 1 — оценщики

### Task 1: правила в `hands.ts` (порядок категорий и младший стрит)

**Files:** Modify `api/src/lib/learn/hands.ts`; Test `api/src/lib/learn/hands.test.ts`

- [ ] **Step 1: тесты (дописать в конец `hands.test.ts`)**

```ts
import { SHORT_DECK_RULES, HOLDEM_RULES, bestHand, compareHands, parseCard } from "./hands";

const cs = (s: string) => s.split(" ").map(parseCard);

describe("short-deck rules", () => {
  it("A-6-7-8-9 is the lowest straight", () => {
    const h = bestHand(cs("As 6d 7c 8h 9s Kd Kc"), SHORT_DECK_RULES);
    expect(h.category).toBe("straight");
    expect(h.ranks).toEqual([9, 8, 7, 6, 1]);
    const six = bestHand(cs("6s 7d 8c 9h Ts 2d 2c"), SHORT_DECK_RULES);
    expect(compareHands(six, h, SHORT_DECK_RULES)).toBeGreaterThan(0);
  });
  it("flush beats full house", () => {
    const flush = bestHand(cs("As 8s Ks 9s 7s"), SHORT_DECK_RULES);
    const boat = bestHand(cs("9h 9d 9c Ks Kd"), SHORT_DECK_RULES);
    expect(compareHands(flush, boat, SHORT_DECK_RULES)).toBeGreaterThan(0);
    expect(compareHands(flush, boat, HOLDEM_RULES)).toBeLessThan(0);
  });
  it("A-6-7-8-9 is not a straight in hold'em", () => {
    expect(bestHand(cs("As 6d 7c 8h 9s")).category).toBe("high_card");
  });
});
```

- [ ] **Step 2:** `cd api && npx vitest run src/lib/learn/hands.test.ts` → FAIL (`SHORT_DECK_RULES` не экспортирован).
- [ ] **Step 3: реализация** — в `hands.ts`:

```ts
// ORDER остаётся как есть; рядом:

/** What differs between hold'em and short deck: the category order and the lowest straight (ace first). */
export interface HandRules { order: readonly Category[]; lowStraight: readonly number[] }
export const HOLDEM_RULES: HandRules = { order: ORDER, lowStraight: [14, 5, 4, 3, 2] };
/** Short deck (36 cards, 6–A): flush above full house, A-6-7-8-9 the lowest straight; straight above trips. */
export const SHORT_DECK_RULES: HandRules = {
  order: ["high_card", "pair", "two_pair", "trips", "straight", "full_house", "flush", "quads", "straight_flush"],
  lowStraight: [14, 9, 8, 7, 6],
};

function straightHigh(ranksDesc: number[], low: readonly number[]): number | null {
  const u = [...new Set(ranksDesc)];
  if (u.length !== 5) return null;
  if (u[0] - u[4] === 4) return u[0];
  if (u.join() === low.join()) return low[1];
  return null;
}
```

В `rank5(cards, rules = HOLDEM_RULES)` заменить `straightHigh(rs)` на `straightHigh(rs, rules.lowStraight)`, а
`sh === 5 ? [5, 4, 3, 2, 1] : seq(sh)` (оба места) на `straightRanks(sh)`, где

```ts
  // the lowest straight plays its ace as 1: [5,4,3,2,1] in hold'em, [9,8,7,6,1] in short deck
  const straightRanks = (h: number) => (h === rules.lowStraight[1] ? [...rules.lowStraight.slice(1), 1] : seq(h));
```

`compareHands(a, b, rules = HOLDEM_RULES)` — `rules.order.indexOf(...)` вместо `ORDER`. `bestHand(cards, rules = HOLDEM_RULES)`
передаёт `rules` в `rank5` и `compareHands`. `explainTie(tied, board, shared = 2, rules = HOLDEM_RULES)` —
`compareHands(bestHand(board, rules), tied, rules)`.

- [ ] **Step 4:** `npx vitest run src/lib/learn/` → PASS (включая весь `quiz.test.ts` — холдем не изменился).
- [ ] **Step 5:** коммит `api: learn — hand rules (category order, lowest straight) for short deck`.

### Task 2: оценщик Омахи

**Files:** Create `api/src/lib/learn/omaha.ts`; Test `api/src/lib/learn/omaha.test.ts`

- [ ] **Step 1: тесты**

```ts
import { describe, expect, it } from "vitest";
import { cardKey, parseCard } from "./hands";
import { omahaBest } from "./omaha";

const cs = (s: string) => s.split(" ").map(parseCard);
const best = (hole: string, board: string) => omahaBest(cs(hole), cs(board));

describe("omahaBest", () => {
  it("one suited card in hand is not a flush", () => {
    expect(best("Ah Kd Qc Js", "2h 5h 8h Th 3c").category).not.toBe("flush");
  });
  it("two suited cards in hand make the flush", () => {
    expect(best("Ah Kh Qc Js", "2h 5h 8h Td 3c").category).toBe("flush");
  });
  it("four to a straight on the board needs two from the hand", () => {
    expect(best("As Ad Kc Kd", "5h 6c 7d 8s 2c").category).toBe("pair");
  });
  it("trips in hand play only as a pair", () => {
    expect(best("Qs Qd Qc 2d", "Ah 7c 9d 3s Kh").category).toBe("pair");
  });
  it("uses exactly two hole cards and three board cards", () => {
    const h = best("9s 9d 4c 2h", "9h 9c Ks 7d 3h");
    expect(h.category).toBe("quads");
    const hole = new Set(["9s", "9d", "4c", "2h"]);
    expect(h.cards.map(cardKey).filter((c) => hole.has(c))).toHaveLength(2);
  });
});
```

- [ ] **Step 2:** `npx vitest run src/lib/learn/omaha.test.ts` → FAIL (модуля нет).
- [ ] **Step 3: реализация**

```ts
// api/src/lib/learn/omaha.ts — Omaha: the best hand of exactly two hole cards and three board cards (6 × 10 tries).
import { bestHand, compareHands, type Card, type Hand } from "./hands";

export function omahaBest(hole: Card[], board: Card[]): Hand {
  if (hole.length !== 4 || board.length !== 5) throw new Error("omahaBest needs 4 hole cards and 5 board cards");
  let best: Hand | null = null;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++)
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 5; c++) {
      const h = bestHand([hole[i], hole[j], board[a], board[b], board[c]]);
      if (!best || compareHands(h, best) > 0) best = h;
    }
  return best!;
}
```

- [ ] **Step 4:** тест → PASS. **Step 5:** коммит `api: learn — Omaha evaluator (two from the hand, three from the board)`.

### Task 3: оценщик разза

**Files:** Create `api/src/lib/learn/razz.ts`; Test `api/src/lib/learn/razz.test.ts`

- [ ] **Step 1: тесты**

```ts
import { describe, expect, it } from "vitest";
import { cardKey, parseCard } from "./hands";
import { compareLow, razzBest } from "./razz";

const low = (s: string) => razzBest(s.split(" ").map(parseCard));

describe("razzBest", () => {
  it("the ace is low and straights/flushes don't count: the wheel", () => {
    expect(low("As 2s 3s 4s 5s Kd Qc").ranks).toEqual([5, 4, 3, 2, 1]);
  });
  it("pairs are skipped: the five lowest distinct ranks", () => {
    expect(low("2s 2d 3c 4h 8s 9d Kc").ranks).toEqual([9, 8, 4, 3, 2]);
  });
  it("lists the five cards high to low", () => {
    expect(low("As 2s 3s 4s 5s Kd Qc").cards.map(cardKey)).toEqual(["5s", "4s", "3s", "2s", "As"]);
  });
  it("compares from the top card down: 8-6-4-3-2 beats 8-7-3-2-A", () => {
    expect(compareLow(low("8s 6d 4c 3h 2s Kd Kc"), low("8d 7c 3s 2h Ac Qd Qh"))).toBeGreaterThan(0);
  });
  it("equal lows tie", () => {
    expect(compareLow(low("8s 6d 4c 3h 2s Kd Kc"), low("8d 6c 4s 3d 2h Qd Qh"))).toBe(0);
  });
  it("needs five distinct ranks", () => {
    expect(() => low("2s 2d 3c 3h 4s 5d Kc")).not.toThrow();
    expect(() => low("2s 2d 2c 3h 3s 4d 4c")).toThrow();
  });
});
```

- [ ] **Step 2:** → FAIL. **Step 3: реализация**

```ts
// api/src/lib/learn/razz.ts — razz (A-5 lowball): the five lowest distinct ranks of seven cards; the ace is 1,
// straights and flushes don't count. The quiz pool never deals a hand with fewer than five distinct ranks.
import type { Card } from "./hands";

export interface LowHand {
  /** High to low, ace = 1: 8-6-4-3-2 is [8,6,4,3,2]. */
  ranks: number[];
  /** The five cards in the same order. */
  cards: Card[];
}
const lowRank = (c: Card) => (c.rank === 14 ? 1 : c.rank);

export function razzBest(cards: Card[]): LowHand {
  const byRank = new Map<number, Card>();
  for (const c of [...cards].sort((a, b) => lowRank(a) - lowRank(b))) if (!byRank.has(lowRank(c))) byRank.set(lowRank(c), c);
  if (byRank.size < 5) throw new Error("razzBest: fewer than five distinct ranks");
  const five = [...byRank.entries()].slice(0, 5).reverse();
  return { ranks: five.map(([r]) => r), cards: five.map(([, c]) => c) };
}

/** > 0 when `a` is the better (lower) hand. */
export function compareLow(a: LowHand, b: LowHand): number {
  for (let i = 0; i < 5; i++) if (a.ranks[i] !== b.ranks[i]) return b.ranks[i] - a.ranks[i];
  return 0;
}
```

- [ ] **Step 4:** → PASS. **Step 5:** коммит `api: learn — razz low evaluator`.

---

## Фаза 2 — общий движок квиза

### Task 4: `QuizGameDef` и движок над ним (холдем без изменений поведения)

**Files:** Create `api/src/lib/learn/quiz-games.ts`; Modify `quiz.ts`, `quiz-deals.ts`, `api/src/contracts/learn.ts`;
Test `quiz.test.ts` (не меняется), новый `api/src/lib/learn/quiz-games.test.ts`.

- [ ] **Step 1: тест на определения игр (с пулами-заглушками пока нельзя — проверяем холдем и разбор id)**

```ts
// api/src/lib/learn/quiz-games.test.ts
import { describe, expect, it } from "vitest";
import { GAMES, QUIZ_GAMES } from "./quiz-games";
import { parseDealId, pickQuiz } from "./quiz";

describe("quiz games", () => {
  it("lists four games", () => expect(QUIZ_GAMES).toEqual(["holdem", "omaha", "short-deck", "razz"]));
  it("holdem ids keep their bare d-prefix; ids of one game are not accepted by another", () => {
    const [d] = pickQuiz(Math.random, "holdem");
    expect(d.id).toMatch(/^d\d\d-/);
    expect(parseDealId(d.id, "holdem")).not.toBeNull();
    expect(parseDealId(d.id, "omaha")).toBeNull();
  });
  it("every game's base ids carry its prefix", () => {
    for (const g of QUIZ_GAMES) for (const d of GAMES[g].deals) expect(d.id.startsWith(GAMES[g].prefix)).toBe(true);
  });
});
```

(Пулы других игр в этой задаче — пустые массивы; тест «каждая игра» проходит на пустых, наполняются в фазе 3.)

- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: тип раздачи** — в `quiz-deals.ts`:

```ts
export interface QuizDealSource {
  id: string; // stable, with the game's prefix: "d01" hold'em, "om01" Omaha, "sd01" short deck, "rz01" razz
  level: QuizLevel;
  /** 5 cards; razz has no board ([]). */
  board: string[];
  players: [QuizPlayerSource, QuizPlayerSource, QuizPlayerSource];
}
/** cards: 2 (hold'em, short deck), 4 (Omaha) or 7 (razz, all face up at showdown). */
export interface QuizPlayerSource { name: { ru: string; en: string }; seat: 1 | 2 | 3 | 4 | 5 | 6; marker?: "D" | "SB" | "BB"; cards: string[] }
```

Экспортировать из `quiz-deals.ts` хелперы `deal`, `LAYOUTS`, `NAMES` для пулов других игр: сделать `deal(n, level, board, holes, prefix = "d")`,
где `holes: string[]` (каждая строка — карты руки через пробел), `board` — строка (для разза `""` → `[]`).

- [ ] **Step 4: `quiz-games.ts`**

```ts
// api/src/lib/learn/quiz-games.ts — what each quiz game is: its pool and how a deal is graded. quiz.ts runs any of them.
import {
  bestHand, cardKey, compareHands, displayCategory, explainTie, explainWin, parseCard, rankLabel, readingOrder,
  HOLDEM_RULES, SHORT_DECK_RULES, type DisplayCategory, type Hand, type HandRules, type WinReason,
} from "./hands";
import { omahaBest } from "./omaha";
import { compareLow, razzBest, type LowHand } from "./razz";
import { QUIZ_DEALS, type QuizDealSource } from "./quiz-deals";
import { OMAHA_DEALS } from "./quiz-deals-omaha";
import { SHORT_DECK_DEALS } from "./quiz-deals-short-deck";
import { RAZZ_DEALS } from "./quiz-deals-razz";

export const QUIZ_GAMES = ["holdem", "omaha", "short-deck", "razz"] as const;
export type QuizGame = (typeof QUIZ_GAMES)[number];
export type QuizCategory = DisplayCategory | "low";
/** Razz: the winner against the best losing low, the card that decided it (pos 1 = the top card). */
export type QuizReason = WinReason | { kind: "low"; win: string; lose: string; pos: number };

export interface Graded {
  /** Indexes of the players who take (a share of) the pot. */
  winners: number[];
  best: { category: QuizCategory; cards: string[] }[];
  reason: QuizReason;
}
export interface QuizGameDef { game: QuizGame; prefix: string; deals: QuizDealSource[]; grade(d: QuizDealSource): Graded }

function winnersBy<H>(hands: H[], cmp: (a: H, b: H) => number): number[] {
  let best = 0;
  for (let i = 1; i < hands.length; i++) if (cmp(hands[i], hands[best]) > 0) best = i;
  return hands.flatMap((h, i) => (cmp(h, hands[best]) === 0 ? [i] : []));
}

/** Hold'em-like grading of five-card hands (hold'em, short deck, Omaha). `boardCanPlay`: false in Omaha. */
function gradeHands(d: QuizDealSource, hands: Hand[], rules: HandRules, boardCanPlay: boolean): Graded {
  const cmp = (a: Hand, b: Hand) => compareHands(a, b, rules);
  const w = winnersBy(hands, cmp);
  let reason: WinReason;
  if (w.length > 1) {
    const tied = hands[w[0]];
    reason = boardCanPlay
      ? explainTie(tied, d.board.map(parseCard), w.length, rules)
      : { kind: "same", category: displayCategory(tied), shared: w.length };
  } else {
    const losers = hands.filter((_, i) => i !== w[0]);
    const runnerUp = losers.reduce((a, b) => (cmp(b, a) > 0 ? b : a));
    const shared = hands.filter((h) => displayCategory(h) === displayCategory(hands[w[0]])).length;
    reason = explainWin(hands[w[0]], runnerUp, shared);
  }
  return { winners: w, best: hands.map((h) => ({ category: displayCategory(h), cards: readingOrder(h).map(cardKey) })), reason };
}

const holdemLike = (rules: HandRules) => (d: QuizDealSource) =>
  gradeHands(d, d.players.map((p) => bestHand([...p.cards, ...d.board].map(parseCard), rules)), rules, true);

function gradeOmaha(d: QuizDealSource): Graded {
  const board = d.board.map(parseCard);
  return gradeHands(d, d.players.map((p) => omahaBest(p.cards.map(parseCard), board)), HOLDEM_RULES, false);
}

function gradeRazz(d: QuizDealSource): Graded {
  const lows: LowHand[] = d.players.map((p) => razzBest(p.cards.map(parseCard)));
  const w = winnersBy(lows, compareLow);
  let reason: QuizReason;
  if (w.length > 1) reason = { kind: "same", category: "low" as never, shared: w.length };
  else {
    const win = lows[w[0]];
    const runnerUp = lows.filter((_, i) => i !== w[0]).reduce((a, b) => (compareLow(b, a) > 0 ? b : a));
    const i = win.ranks.findIndex((r, k) => r !== runnerUp.ranks[k]);
    reason = { kind: "low", win: rankLabel(win.ranks[i]), lose: rankLabel(runnerUp.ranks[i]), pos: i + 1 };
  }
  return { winners: w, best: lows.map((l) => ({ category: "low", cards: l.cards.map(cardKey) })), reason };
}

export const GAMES: Record<QuizGame, QuizGameDef> = {
  holdem: { game: "holdem", prefix: "d", deals: QUIZ_DEALS, grade: holdemLike(HOLDEM_RULES) },
  omaha: { game: "omaha", prefix: "om", deals: OMAHA_DEALS, grade: gradeOmaha },
  "short-deck": { game: "short-deck", prefix: "sd", deals: SHORT_DECK_DEALS, grade: holdemLike(SHORT_DECK_RULES) },
  razz: { game: "razz", prefix: "rz", deals: RAZZ_DEALS, grade: gradeRazz },
};
```

`WinReason` с `kind: "same"` типизирован категорией `DisplayCategory`; чтобы разз мог сказать `category: "low"`,
расширить в `hands.ts` `WinReason`-вариант `same` до `category: DisplayCategory | "low"` и убрать `as never`.
Пулы-заглушки: создать `quiz-deals-omaha.ts`, `quiz-deals-short-deck.ts`, `quiz-deals-razz.ts` с
`export const OMAHA_DEALS: QuizDealSource[] = [];` и т. д.

- [ ] **Step 5: движок `quiz.ts`** — переписать над `QuizGameDef`, сохранив экспорты и сигнатуры холдема:
  - `evaluate`, `reasonOf`, `answerOf(d, game = "holdem")` → через `GAMES[game].grade(d)`.
  - `BY_ID` и `BASE` — по игре: `const POOLS = new Map(QUIZ_GAMES.map((g) => [g, { byId: new Map(...), base: GAMES[g].deals.map((d) => ({ d, answer: answerOf(d, g) })) }]))`.
  - `parseDealId(id, game = "holdem")` — ищет базовую раздачу только в пуле своей игры.
  - `toDto(d, game = "holdem")` — из `grade`: `players[i].best = graded.best[i]`, `winners`, `answer`, `reason`.
  - `pickQuiz(rnd = Math.random, game: QuizGame = "holdem")` — тот же алгоритм на `POOLS.get(game).base`.
  - `verifyQuiz(answers, game = "holdem")` — то же, с `parseDealId(a.id, game)` и `answerOf(..., game)`.
  - `transformDeal` не меняется (масти меняются и у разза — ответ от мастей не зависит).
  - `QuizDealDto.players[].best.category: QuizCategory`, `reason: QuizReason`.
- [ ] **Step 6: контракты** — `api/src/contracts/learn.ts`:

```ts
const category = z.enum(["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush", "royal_flush", "low"]);
export const quizGameSchema = z.enum(["holdem", "omaha", "short-deck", "razz"]);
// в quizReasonSchema добавить вариант:
  /** Razz: the winner's low against the best losing low; pos = which card from the top decided (1 = the top). */
  z.object({ kind: z.literal("low"), win: z.string(), lose: z.string(), pos: z.int() }),
export const quizSchema = z.object({ game: quizGameSchema, deals: z.array(quizDealSchema) });
export const myQuizzesSchema = z.object({ passed: z.array(quizGameSchema) });
```

`board: z.array(z.string())` уже допускает пустой массив. Затем `npm run contracts`.
- [ ] **Step 7:** `npx vitest run src/lib/learn/ src/contracts` → PASS (весь старый `quiz.test.ts` зелёный без правок).
- [ ] **Step 8:** коммит `api: learn — quiz engine over game definitions (hold'em unchanged)`.

---

## Фаза 3 — пулы раздач

Общие правила для трёх задач:
- 36 базовых раздач на игру: 12 easy, 12 medium, 12 hard; среди medium/hard не меньше 4 делёжей; easy — без делёжа.
  Смысл уровней — как в шапке `quiz-deals.ts`.
- Номера 01–36, id `om01`/`sd01`/`rz01`, раздачи строятся хелпером `deal(n, level, board, holes, prefix)`.
- Ответы в пуле не хранятся. В тесте — рукописная таблица `GOLDEN` (id → 0/1/2/"split"), составленная **до** запуска
  оценщика, по разбору раздачи вручную; несовпадение = ошибка либо в таблице, либо в раздаче — разобраться, а не
  переписать таблицу под оценщик.
- Каждая раздача учит одной ловушке; в комментарии над раздачей — какой (одна строка).
- Тест пула (по образцу `describe("quiz pool")` в `quiz.test.ts`): ≥ 36 раздач, уникальные id; ни одна карта не
  повторяется в раздаче; формат карт; уровни и делёжи как выше; `GOLDEN` покрывает все раздачи и совпадает с
  `answerOf(d, game)`; `pickQuiz(…, game)` 200 раз даёт 10 разных базовых раздач в порядке 3/4/3, 1–2 делёжа,
  каждое место выигрывает ≥ 2 раз; `verifyQuiz` принимает 10 верных ответов и не принимает id чужой игры.

### Task 5: пул Омахи (`quiz-deals-omaha.ts`, `quiz-omaha.test.ts`)

Ловушки по уровням: **easy** — разные категории без подвоха (сет против пары, флеш против стрита, где обе
руки честно из 2+3). **medium** — флеш одной картой на руке (не флеш), четыре карты стрита на столе без двух
нужных на руке, «тройка на руке — только пара», кикер внутри одной категории с двумя картами руки.
**hard** — две пары на руке при спаренном столе, натс-флеш против второго флеша, делёж при одинаковых двух
картах руки, «каре на столе не играет» (на столе пара + пара, на руке нет нужной карты).

Пример (пишется так):

```ts
// om07 — Анна держит одну черву: на столе четыре червы, но флеша у неё нет; Борис забирает двумя парами.
deal(7, M, "2h 5h 8h Th 3c", ["Ah Kd Qc Js", "Ts 8d 4c 4s", "9c 7d 6s 2d"], "om"),
```

Дополнительный тест пула: у каждого игрока ровно 4 карты, на столе 5.

- [ ] Steps: тест пула (FAIL на пустом пуле) → 36 раздач + `GOLDEN` → PASS → коммит
  `api: learn — Omaha quiz pool (36 deals)`.

### Task 6: пул шорт-дека (`quiz-deals-short-deck.ts`, `quiz-short-deck.test.ts`)

Ловушки: **easy** — разные категории, общие с холдемом. **medium** — флеш против фулл-хауса (флеш выигрывает),
A-6-7-8-9 против старшей карты/пары, стрит от туза до девятки против стрита 6-10. **hard** — флеш против
фулл-хауса на спаренном столе, A-6-7-8-9 против 6-7-8-9-10, делёж стритом на столе.

Дополнительные тесты пула:

```ts
it("only cards 6 and up", () => {
  for (const d of SHORT_DECK_DEALS) for (const c of [...d.board, ...d.players.flatMap((p) => p.cards)])
    expect("6789TJQKA").toContain(c[0]);
});
it("no deal is decided by straight vs trips (rules differ between rooms)", () => {
  const tripsUp = { ...SHORT_DECK_RULES, order: ["high_card", "pair", "two_pair", "straight", "trips", "full_house", "flush", "quads", "straight_flush"] as const };
  for (const d of SHORT_DECK_DEALS) {
    const hands = d.players.map((p) => bestHand([...p.cards, ...d.board].map(parseCard), tripsUp));
    const w = (rules: HandRules) => /* индексы победителей по правилам */ winnersOf(hands, rules);
    expect(w(tripsUp)).toEqual(w(SHORT_DECK_RULES));
  }
});
```

(`winnersOf(hands, rules)` — локальный помощник в тесте: тот же цикл, что `winnersBy` в `quiz-games.ts`, с
`compareHands(a, b, rules)`.)

- [ ] Steps: тест → 36 раздач + `GOLDEN` → PASS → коммит `api: learn — short-deck quiz pool (36 deals)`.

### Task 7: пул разза (`quiz-deals-razz.ts`, `quiz-razz.test.ts`)

`board: ""` → `[]`, у каждого игрока 7 карт (в комментарии — какие три были закрыты не важно: показываем все).
Ловушки: **easy** — у одного семёрка-лоу, у других девятка и король. **medium** — туз как единица (A-2-3-4-7
против 2-3-4-5-8), пара не идёт в лоу (у игрока много маленьких карт, но парных), стрит 5-4-3-2-A — лучшая рука.
**hard** — равная старшая карта, решает вторая/третья (8-6-4-3-2 против 8-7-3-2-A), флеш не мешает лоу, делёж при
равных пяти картах.

Дополнительный тест: у каждого игрока 7 карт и ≥ 5 разных достоинств, стола нет.

- [ ] Steps: тест → 36 раздач + `GOLDEN` → PASS → коммит `api: learn — razz quiz pool (36 deals)`.

---

## Фаза 4 — API

### Task 8: ключи журнала и `GET /learn/quiz?game=`

**Files:** Create `api/src/lib/learn/quiz-keys.ts`, test; Modify `api/src/routes/learn.ts`, test `api/src/routes/learn.test.ts`
(создать, если нет, по образцу других роут-тестов с `supertest`).

- [ ] **Step 1: тесты**

```ts
// quiz-keys.test.ts
import { gameOfQuizKey, quizKey } from "./quiz-keys";
it("hold'em keeps its old key; other games get their own", () => {
  expect(quizKey("holdem", "u1")).toBe("quiz:u1");
  expect(quizKey("razz", "u1")).toBe("quiz:razz:u1");
  expect(gameOfQuizKey("quiz:u1", "u1")).toBe("holdem");
  expect(gameOfQuizKey("quiz:short-deck:u1", "u1")).toBe("short-deck");
  expect(gameOfQuizKey("quiz:poker:u1", "u1")).toBeNull();
});
```

```ts
// learn.test.ts
it("GET /learn/quiz defaults to hold'em", async () => {
  const r = await request(app).get("/learn/quiz");
  expect(r.body.game).toBe("holdem");
  expect(r.body.deals[0].id).toMatch(/^d\d\d-/);
});
it("GET /learn/quiz?game=razz", async () => {
  const r = await request(app).get("/learn/quiz?game=razz");
  expect(r.body.game).toBe("razz");
  expect(r.body.deals).toHaveLength(10);
  expect(r.body.deals[0].board).toEqual([]);
});
it("unknown game → 400", async () => expect((await request(app).get("/learn/quiz?game=stud")).status).toBe(400));
```

- [ ] **Step 2:** → FAIL. **Step 3: реализация**

```ts
// api/src/lib/learn/quiz-keys.ts — the ledger key of a quiz's +10: hold'em keeps the key it had before other games.
import { QUIZ_GAMES, type QuizGame } from "./quiz-games";
export const quizKey = (game: QuizGame, userId: string) => (game === "holdem" ? `quiz:${userId}` : `quiz:${game}:${userId}`);
export function gameOfQuizKey(key: string, userId: string): QuizGame | null {
  return QUIZ_GAMES.find((g) => quizKey(g, userId) === key) ?? null;
}
```

```ts
// api/src/routes/learn.ts
router.get("/quiz", (req, res) => {
  const parsed = quizGameSchema.safeParse(req.query.game ?? "holdem");
  if (!parsed.success) { sendError(res, 400, "invalid_game", "game: holdem | omaha | short-deck | razz"); return; }
  res.set("Cache-Control", "no-store");
  res.json({ game: parsed.data, deals: pickQuiz(Math.random, parsed.data) });
});
```

- [ ] **Step 4:** → PASS. **Step 5:** коммит `api: GET /learn/quiz?game=`.

### Task 9: `POST /me/quiz` с игрой, `GET /me/quizzes`

**Files:** Modify `api/src/routes/me.ts`; Test `api/src/routes/me.test.ts` (раздел quiz).

- [ ] **Step 1: тесты** (по образцу существующих тестов `/me/quiz` в `me.test.ts`, fakePrisma):
  - без `game` — ключ `quiz:<user>`, как раньше (существующие тесты не меняются);
  - `{ game: "razz", answers: <10 верных из pickQuiz(rnd,"razz")> }` → `applyPoints` с ключом `quiz:razz:<user>`, `awarded: true`;
  - ответы раззовые, а `game: "omaha"` → `perfect: false`, очков нет;
  - `game: "stud"` → 400;
  - `GET /me/quizzes` при записях `quiz:u1` и `quiz:razz:u1` → `{ passed: ["holdem", "razz"] }` (в порядке `QUIZ_GAMES`).
- [ ] **Step 2:** → FAIL. **Step 3: реализация**

```ts
const quizBody = z.object({
  game: quizGameSchema.default("holdem"),
  answers: z.array(z.object({ id: z.string().max(20), answer: quizAnswerSchema })).max(20),
});
// в обработчике:
  const { game, answers } = parsed.data;
  const perfect = verifyQuiz(answers, game);
  const key = quizKey(game, userId);
  ...applyPoints(tx, { userId, delta: QUIZ_POINTS, reason: "QUIZ", key })
  ...creditReferrer(tx, { friendId: userId, earned: QUIZ_POINTS, source: "QUIZ", sourceKey: key })
  if (perfect) await onQuizPassed(tx, { userId, game, now: new Date() });

// GET /me/quizzes — which quizzes the user has passed 10/10 (their +10 entries in the ledger)
router.get("/quizzes", asyncHandler(async (req: AuthRequest, res) => {
  const rows = await prisma.pointsEntry.findMany({ where: { userId: req.userId!, reason: "QUIZ" }, select: { key: true } });
  const passed = new Set(rows.map((r) => gameOfQuizKey(r.key, req.userId!)));
  res.json({ passed: QUIZ_GAMES.filter((g) => passed.has(g)) });
}));
```

Комментарий над `POST /me/quiz` обновить: «+10 once per user and game for the first 10/10».
- [ ] **Step 4:** → PASS; `npm run contracts`, если схема тела вынесена в контракты. **Step 5:** коммит
  `api: POST /me/quiz per game, GET /me/quizzes`.

### Task 10: «Микс-игрок»

**Files:** Modify `catalog.ts`, `counters.ts`, `on-daily.ts`, `backfill.ts`; Tests `on-daily.test.ts`, `backfill.test.ts`, `catalog.test.ts`.

- [ ] **Step 1: тесты**
  - `onQuizPassed(tx, { userId, game: "razz", now })` при 3 записях QUIZ → `applyUpdates` с `{ key: "mix-player", set: 3 }` и без `quiz-master`;
  - `game: "holdem"` → и `quiz-master: 1`, и `mix-player: <count>`;
  - backfill ставит `mix-player` по числу записей QUIZ;
  - в каталоге у `mix-player` нет `soon`, он в `COUNTED`.
- [ ] **Step 2:** → FAIL. **Step 3: реализация**

```ts
// counters.ts
/** «Микс-игрок»: quizzes passed 10/10 — one QUIZ ledger entry per game (lib/learn/quiz-keys.ts). */
export const countMixPlayer = (tx: Tx, userId: string) => tx.pointsEntry.count({ where: { userId, reason: "QUIZ" } });

// on-daily.ts
export async function onQuizPassed(tx: Tx, q: { userId: string; game: QuizGame; now: Date }): Promise<void> {
  if (!(await lockForAchievements(tx, q.userId))) return;
  const updates = [{ key: "mix-player", set: await countMixPlayer(tx, q.userId) }];
  if (q.game === "holdem") updates.unshift({ key: "quiz-master", set: 1 });
  await applyUpdates(tx, q.userId, updates, q.now);
}
```

`backfill.ts` — рядом с `quiz-master` добавить `{ key: "mix-player", set: await countMixPlayer(tx, userId) }`.
`catalog.ts` — у `mix-player` убрать `soon: true`; описание «Пройди без ошибок квизы по трём разным играм» /
“Get a perfect score on quizzes for three different games”; шапку файла (««Микс-игрок» soon») поправить.
Проверить, что в web нет особой логики для `mix-player`/`soon`, которая сломается (grep `soon`).
- [ ] **Step 4:** весь api: `npx vitest run && npx tsc --noEmit` → PASS. **Step 5:** коммит
  `api: «Микс-игрок» counts quizzes passed across games`.

Примечание для PR: у пользователей, чей бэкфилл уже прошёл, «Микс-игрок» покажет прогресс после следующего 10/10
в любом квизе (тогда счётчик учтёт и прошлый холдем).

---

## Фаза 5 — web

### Task 11: данные — хуки, хранилище прогона, гостевой «claim»

**Files:** Modify `web/src/hooks/use-quiz.ts`, `web/src/lib/learn/quiz-state.ts` (+test), `web/src/components/learn/quiz-claim.tsx`;
Create `web/src/lib/learn/quiz-games.ts`.

- [ ] **Step 1: тесты `quiz-state.test.ts`** — отложенный прогон сохраняет и возвращает `{ game, answers }`; старая
  запись без `game` читается как холдем; лучший результат хранится по ключу `pokerlife:quiz:best:<game>`
  (холдем читает и старый ключ `pokerlife:quiz:best`).
- [ ] **Step 2:** → FAIL. **Step 3: реализация**

```ts
// web/src/lib/learn/quiz-games.ts — the quiz games the site offers, in hub order, with the page that explains each.
export const QUIZ_GAMES = ["holdem", "omaha", "short-deck", "razz"] as const;
export type QuizGame = (typeof QUIZ_GAMES)[number];
export const isQuizGame = (s: string): s is QuizGame => (QUIZ_GAMES as readonly string[]).includes(s);
/** The rules page each quiz links to (its learn slug). */
export const QUIZ_RULES: Record<QuizGame, string> = {
  holdem: "/learn/hand-rankings", omaha: "/learn/omaha", "short-deck": "/learn/short-deck", razz: "/learn/razz",
};
```

`use-quiz.ts`: `useQuizDeals(game)` — ключ `["learn", "quiz", game]`, адрес `/learn/quiz?game=${game}`;
`useSubmitQuiz()` — `mutationFn: ({ game, answers })`, тело `{ game, answers }`, после успеха ещё
`invalidateQueries({ queryKey: MY_QUIZZES_KEY })`; `useRunSubmit(firstId)` — по `variables.answers[0].id`;
`useMyQuizzes()` — `["me", "quizzes"]`, `/me/quizzes`, только при наличии токена.
`quiz-state.ts`: `savePendingRun(game, answers)`, `takePendingRun(): { game, answers } | null`; лучший результат — по игре.
`quiz-claim.tsx`: `mutate(run)` с `{ game, answers }`.
- [ ] **Step 4:** `npx vitest run src/lib/learn src/hooks` → PASS, `npx tsc --noEmit` (покажет все места, где
  поменялась форма вызова — исправить). **Step 5:** коммит `web: quiz data per game`.

### Task 12: каркас квиза и столы игр

**Files:** Modify `web/src/app/[locale]/learn/quiz/quiz-view.tsx`; Create `.../quiz/deal-table.tsx`, `.../quiz/razz-rows.tsx`;
Modify `web/src/lib/learn/quiz-reason.ts` (+test), `web/messages/{ru,en}.json`.

- [ ] **Step 1: тест `quiz-reason.test.ts`** — `{ kind: "low", win: "7", lose: "8", pos: 1 }` →
  «Ниже рука с семёркой во главе: 7 против 8.»; `pos: 2` → «Старшие карты равны — решает вторая: 6 против 7.»;
  `{ kind: "same", category: "low", shared: 2 }` → «Одинаковые пять карт — банк делят.» (EN — аналогично).
- [ ] **Step 2:** → FAIL. **Step 3: реализация**
  - `quiz-reason.ts`: `case "low": return t("quiz.reason.low", { win: r.win, lose: r.lose, pos: r.pos });`;
    `same` с `category: "low"` — `t("quiz.reason.sameLow", { shared })`.
  - `messages`: `learn.hand.low` («лоу» / “low”); `learn.quiz.reason.low`
    (ICU select по `pos`: 1 — «Ниже рука с {win} во главе: {win} против {lose}.», иначе «Старшие карты равны —
    решает {pos, selectordinal, …}: {win} против {lose}.»); `learn.quiz.reason.sameLow`;
    `learn.quiz.games.<game>.{title, question, questionHint, seoTitle, description, intro, introTitle, hub}` для
    четырёх игр (холдем — перенести текущие `learn.quiz.title/question/...`, ключи старых мест заменить).
    Вопрос разза — «Чья рука ниже?», остальных — «Кто выиграл?». Плашка шорт-дека
    `learn.quiz.games.short-deck.note` — «Флеш старше фулл-хауса · A-6-7-8-9 — стрит».
  - `QuizView({ game })`: заголовок и подсказки из `learn.quiz.games.<game>`, данные `useQuizDeals(game)`,
    отправка `{ game, answers }`, ссылка «Правила» → `QUIZ_RULES[game]`.
  - `deal-table.tsx` выносит из `DealScreen` отрисовку стола: для `holdem`, `short-deck`, `omaha` — текущий
    `PokerTable` (у Омахи `seat.cards` из 4 карт; проверить в браузере, что 4 карты помещаются на 390 — при
    нехватке места в `PokerTable`/`TableSeat` добавить проп `cards="four"` с уменьшенным размером карты);
    для `short-deck` над столом — плашка `note`. Для `razz` — `RazzRows`.
  - `razz-rows.tsx`: три строки (имя, 7 карт `PlayingCard size="sm"`, на раскрытии — подпись «8-6-4-3-2» и
    подсветка пяти карт лоу через существующие состояния карт `win`/`dim`); клик по строке = ответ (как `onSeat`),
    кнопки ответов в панели — те же, что у стола.
  - Подсветка лучших пяти: у всех игр — `deal.players[i].best.cards` (у Омахи это подсвечивает ровно 2 карты руки).
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit && npm run lint` → PASS. **Step 5:** коммит
  `web: quiz view for Omaha, short deck and razz`.

### Task 13: хаб, страницы игр, баннеры, sitemap

**Files:** Modify `web/src/app/[locale]/learn/quiz/page.tsx` (хаб); Create `.../learn/quiz/[game]/page.tsx`;
Modify `web/src/content/learn/types.ts`, `web/src/components/learn/blocks.tsx`, `web/src/content/learn/{ru,en}/{omaha,short-deck,razz}.ts`,
`web/src/lib/sitemap.ts` (+test), `messages`.

- [ ] **Step 1: тесты** — `sitemap.test.ts`: есть `/learn/quiz` и четыре `/learn/quiz/<game>` в обеих локалях;
  тест блоков (если есть `blocks.test.tsx`; иначе — тест функции ссылки баннера): `quizBanner` с `href` ведёт туда,
  без — на `/learn/quiz`.
- [ ] **Step 2:** → FAIL. **Step 3: реализация**
  - `[game]/page.tsx`: `generateStaticParams` по `QUIZ_GAMES`; неизвестная игра — `notFound()`; метаданные из
    `learn.quiz.games.<game>`; разметка — нынешняя страница квиза (хлебные крошки «Обучение / Квизы / <игра>»,
    `QuizView game`, вводный текст со ссылками на правила игры).
  - `page.tsx` (хаб): h1 «Квизы», 4 карточки (`Link` на `/learn/quiz/<game>`, название, вопрос, «10 раздач»),
    справа на карточке — «✓ 10/10» если `useMyQuizzes().data.passed` содержит игру, иначе «+10 очков».
    Отметки — в маленьком клиентском компоненте `quiz-hub-marks.tsx`, остальное рендерит сервер. Внизу — строка про
    «Микс-игрок»: «Пройди три квиза без ошибок — ачивка «Микс-игрок» и +80 очков».
  - `types.ts`: `{ t: "quizBanner"; title?: string; text?: string; href?: string }`; `blocks.tsx` — ссылка
    баннера `block.href ?? "/learn/quiz"`; в контенте Омахи, шорт-дека и разза (ru и en) — `href: "/learn/quiz/omaha"` и т. д.
  - `sitemap.ts`: хаб + четыре страницы, `QUIZ_UPDATED = "2026-12-14"`.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit && npm run lint` → PASS. **Step 5:** коммит
  `web: quiz hub and per-game quiz pages`.

### Task 14: проверка в браузере

- [ ] Поднять локально api и web из worktree (порты, не занятые основной копией: api 4100, web 3100 —
  `PORT=4100 npm run dev` в api, `NEXT_PUBLIC_API_URL=http://localhost:4100 npx next dev -p 3100` в web; проверить,
  что CORS api пускает 3100, при необходимости — переменной окружения в команде, не правкой `.env`).
- [ ] На 1280 и 390 (эмуляция устройства): хаб; по одному полному прогону каждой игры с намеренной ошибкой;
  раскрытие ответа (подсветка 2 карт руки в Омахе, плашка шорт-дека, подпись лоу в раззе); итог; повтор.
  Вошедшим тестовым пользователем локальной базы: 10/10 в трёх играх → +10 за каждую, «✓ 10/10» на хабе,
  уведомление «Микс-игрок».
- [ ] Исправить найденное, отдельными коммитами `web: game quizzes — fixes from the browser check`.
- [ ] Удалить созданные проверкой записи в локальной базе (очки, ачивки тестового пользователя) — так же, как
  после проверки уведомлений об ачивках.

---

## Самопроверка плана (сделана)

- Покрытие спецификации: хаб и адреса — T13; три игры и их ловушки — T2, T3, T1, T5–T7; уровни и защита
  префиксом — T4, T5–T7; API и обратная совместимость — T8, T9; «Микс-игрок» — T10; гости — T11 (отложенный прогон
  с игрой); баннеры — T13; тесты и браузер — в каждой задаче и T14.
- Имена согласованы: `QuizGame`, `QUIZ_GAMES`, `GAMES`, `quizKey`, `gameOfQuizKey`, `countMixPlayer`,
  `onQuizPassed({ userId, game, now })`, `pickQuiz(rnd, game)`, `verifyQuiz(answers, game)`, `parseDealId(id, game)`.
- Решено по ходу: разз всегда с ≥ 5 разными достоинствами у каждого (категория всегда `low`); причина делёжа
  в Омахе — всегда «same» (стол сам не играет).
