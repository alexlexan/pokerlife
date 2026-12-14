# Квизы: стад «Кто ходит первым?» и Омаха хай-лоу «Кто что забирает?» — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** два новых квиза (`stud`, `omaha-hi-lo`) и ответ на раздачу из «шагов» (у хай-лоу два: хай и лоу).

**Architecture:** оценка раздачи (`QuizGameDef.grade`) возвращает `{ steps }`; у старых игр один шаг `pot` с
прежними `winners/best/reason`, у стада один шаг `first`, у хай-лоу `hi` и `lo`. API отдаёт `steps` и сохраняет
старые поля (= первый шаг); `POST /me/quiz` принимает ответ одиночным значением или массивом по шагам. Web: панель
ответов идёт по шагам раздачи; стад рисуется рядами (как разз), с рубашками; хай-лоу — столом Омахи.

**Tech Stack:** Express 5, zod-контракты (`npm run contracts` → `web/src/types/contracts.d.ts`), vitest;
Next.js 16, next-intl, TanStack Query, Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-12-14-stud-hilo-quizzes-design.md`. Уточнения по ходу плана:
- варианты ответа шага не передаются в API: они следуют из ключа шага (`STEP_OPTIONS` в api и web);
- у раздачи стада в пуле и в API **только открытые карты** (закрытые — две рубашки на экране, их значения квизу
  не нужны); улица = `2 + число открытых карт`.

---

## Правила работы

- Рабочая копия `/Users/aleks/Documents/PokerLife` всегда на `main` (по ней ходят запуски редакции). Вся работа — в
  worktree `/Users/aleks/Documents/PokerLife-quizzes2`, ветка `feat/stud-hilo-quizzes`.
- Не трогать `.env*` (можно скопировать `../PokerLife/api/.env` и `../PokerLife/web/.env.local` в worktree).
- Каждый коммит заканчивается пустой строкой и `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Файлы
  добавлять по имени.
- После изменения контрактов: `cd api && npm run contracts` (иначе `contracts.test.ts` падает).
- Проверки: api — `npx vitest run <файл>`, в конце фазы `npx vitest run && npx tsc --noEmit`; web —
  `npx vitest run && npx tsc --noEmit && npm run lint`.
- Тексты RU+EN; правила игр — как на наших страницах `seven-card-stud` и `omaha-hi-lo` (не выдумывать).

## Файлы

**API (`api/src/lib/learn/`)**
- Create `stud.ts` — `upHand`, `compareUp`, `compareBringIn`.
- Modify `razz.ts` — экспорт `lowRank`, новая `lowFive(cards)`.
- Modify `omaha.ts` — `omahaLow(hole, board)`.
- Modify `quiz-games.ts` — `Graded = { steps }`, `QuizStepKey`, `STEP_OPTIONS`, игры `stud` и `omaha-hi-lo`,
  `shape.hole` — список допустимых чисел карт.
- Modify `quiz.ts` — `answersOf`, `QuizStepAnswer`, `toDto` со `steps`, `verifyQuiz` по шагам, `pickQuiz` считает
  победителя после перестановки мастей.
- Modify `quiz-deals.ts` — комментарии про стад; `studDeal` (раздача без стола и меток).
- Create `quiz-deals-stud.ts`, `quiz-deals-omaha-hi-lo.ts` — пулы.
- Tests: `stud.test.ts`, `razz.test.ts` (+`lowFive`), `omaha.test.ts` (+`omahaLow`), `quiz-games.test.ts`,
  `quiz-stud.test.ts`, `quiz-omaha-hi-lo.test.ts`, `quiz.test.ts` (+ответы массивом).

**API (прочее)**
- Modify `api/src/contracts/learn.ts` — игры, причины `up`/`bringIn`/`bringInSuit`/`noLow`, `steps`, ответ-массив.
- Modify `api/src/routes/me.ts` — тело `POST /me/quiz` принимает ответ-массив (`quizBody` уже берёт схему из
  контракта); тест в `me.test.ts`.

**Web**
- Modify `web/src/lib/learn/quiz-games.ts` — две игры, `STEP_OPTIONS`.
- Modify `web/src/lib/learn/quiz-state.ts` — ответ раздачи = массив по шагам, действие `back`, отложенный прогон.
- Modify `web/src/lib/learn/quiz-reason.ts`, `web/messages/{ru,en}.json` — новые причины и тексты.
- Modify `web/src/lib/learn/quiz-cards.ts` — карты стада и хай-лоу после ответа.
- Modify `web/src/app/[locale]/learn/quiz/razz-rows.tsx` — рубашки, подпись в ряду для стада.
- Modify `deal-table.tsx`, `deal-screen.tsx`, `quiz-view.tsx`, `quiz-done.tsx`, `page.tsx` (хаб).
- Modify `web/src/content/learn/{ru,en}/{seven-card-stud,omaha-hi-lo}.ts` — `quizBanner.href`.
- Modify `web/src/lib/sitemap.ts` (+test).

---

## Фаза 0 — рабочее место

### Task 0: зависимости и зелёная база

- [ ] **Step 1:** в worktree скопировать env и поставить зависимости:
```bash
cd /Users/aleks/Documents/PokerLife-quizzes2
cp ../PokerLife/api/.env api/.env && cp ../PokerLife/web/.env.local web/.env.local
(cd api && npm ci && npx prisma generate) && (cd web && npm ci)
```
- [ ] **Step 2:** `cd api && npx vitest run && npx tsc --noEmit`; `cd web && npx vitest run && npx tsc --noEmit` — всё PASS.
- [ ] **Step 3:** `git status` чистый (спецификация и план уже в ветке).

---

## Фаза 1 — оценщики

### Task 1: открытые руки стада (`stud.ts`)

**Files:** Create `api/src/lib/learn/stud.ts`, `api/src/lib/learn/stud.test.ts`.

- [ ] **Step 1: тесты**
```ts
// api/src/lib/learn/stud.test.ts
import { describe, expect, it } from "vitest";
import { parseCard } from "./hands";
import { compareBringIn, compareUp, upHand } from "./stud";

const cards = (s: string) => s.split(" ").map(parseCard);
const up = (s: string) => upHand(cards(s));

describe("upHand", () => {
  it("reads categories from 2–4 open cards; no straights or flushes", () => {
    expect(up("9s 9h Kd").category).toBe("pair");
    expect(up("9s 9h Kd Kc").category).toBe("two_pair");
    expect(up("9s 9h 9d").category).toBe("trips");
    expect(up("9s 9h 9d 9c").category).toBe("quads");
    expect(up("5h 6h 7h 8h").category).toBe("high_card"); // four to a straight flush: still high card
  });
  it("groups: the made ranks first, then kickers high to low", () => {
    expect(up("Kd 9s 7c 9h").groups).toEqual([9, 13, 7]);
    expect(up("Kd 9s 9h Kc").groups).toEqual([13, 9]);
  });
});

describe("compareUp", () => {
  it("a pair beats ace-king; two pair beat aces; the kicker decides equal pairs", () => {
    expect(compareUp(up("3c 3d"), up("As Kh"))).toBeGreaterThan(0);
    expect(compareUp(up("4c 4d 2s 2h"), up("Ac Ad Kh Qs"))).toBeGreaterThan(0);
    expect(compareUp(up("9c 9d Kh"), up("9s 9h Qd"))).toBeGreaterThan(0);
    expect(compareUp(up("9c 9d Kh"), up("9s 9h Kd"))).toBe(0);
  });
});

describe("compareBringIn", () => {
  it("the lower door card brings in; the ace is high; clubs < diamonds < hearts < spades", () => {
    expect(compareBringIn(parseCard("2s"), parseCard("3c"))).toBeGreaterThan(0);
    expect(compareBringIn(parseCard("Kc"), parseCard("Ac"))).toBeGreaterThan(0);
    expect(compareBringIn(parseCard("2c"), parseCard("2d"))).toBeGreaterThan(0);
    expect(compareBringIn(parseCard("2h"), parseCard("2s"))).toBeGreaterThan(0);
  });
});
```
- [ ] **Step 2:** `cd api && npx vitest run src/lib/learn/stud.test.ts` → FAIL (модуля нет).
- [ ] **Step 3: реализация**
```ts
// api/src/lib/learn/stud.ts — seven-card stud, who acts first (our seven-card-stud page): on third street the lowest
// door card brings in (the ace is high; equal ranks — clubs < diamonds < hearts < spades); from fourth street the
// best open hand acts first: quads > trips > two pair > pair > high card, then the ranks; 2–4 open cards make no
// straight or flush.
import type { Card } from "./hands";

export type UpCategory = "high_card" | "pair" | "two_pair" | "trips" | "quads";
const ORDER: UpCategory[] = ["high_card", "pair", "two_pair", "trips", "quads"];

export interface UpHand {
  category: UpCategory;
  /** Ranks by group: the made ranks first (bigger group, then higher), then kickers high to low. */
  groups: number[];
  /** The open cards in the same order. */
  cards: Card[];
}

export function upHand(cards: Card[]): UpHand {
  const byRank = new Map<number, Card[]>();
  for (const c of cards) byRank.set(c.rank, [...(byRank.get(c.rank) ?? []), c]);
  const groups = [...byRank.entries()].sort((a, b) => b[1].length - a[1].length || b[0] - a[0]);
  const [first = 0, second = 0] = groups.map(([, cs]) => cs.length);
  const category: UpCategory =
    first === 4 ? "quads" : first === 3 ? "trips" : first === 2 && second === 2 ? "two_pair" : first === 2 ? "pair" : "high_card";
  return { category, groups: groups.map(([r]) => r), cards: groups.flatMap(([, cs]) => cs) };
}

/** > 0 when `a` is the stronger open hand. */
export function compareUp(a: UpHand, b: UpHand): number {
  const d = ORDER.indexOf(a.category) - ORDER.indexOf(b.category);
  if (d) return d;
  for (let i = 0; i < Math.max(a.groups.length, b.groups.length); i++) {
    const x = a.groups[i] ?? 0, y = b.groups[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}

const SUIT_ORDER = "cdhs";
/** > 0 when door card `a` brings in before `b`: the lower rank (ace high), then the lower suit. */
export const compareBringIn = (a: Card, b: Card): number =>
  b.rank - a.rank || SUIT_ORDER.indexOf(b.suit) - SUIT_ORDER.indexOf(a.suit);
```
- [ ] **Step 4:** тест → PASS.
- [ ] **Step 5:** коммит `api: learn — stud open hands and the bring-in`.

### Task 2: лоу Омахи хай-лоу (`razz.ts` → `lowFive`, `omaha.ts` → `omahaLow`)

**Files:** Modify `razz.ts`, `omaha.ts`; tests `razz.test.ts`, `omaha.test.ts`.

- [ ] **Step 1: тесты** — в конец `razz.test.ts`:
```ts
import { lowFive } from "./razz";
describe("lowFive (eight or better)", () => {
  const c = (s: string) => s.split(" ").map(parseCard);
  it("five distinct ranks, none above 8, ace = 1; read high to low", () => {
    expect(lowFive(c("Ah 2c 5d 7s 8h"))!.ranks).toEqual([8, 7, 5, 2, 1]);
    expect(lowFive(c("Ah 2c 5d 7s 9h"))).toBeNull(); // a nine
    expect(lowFive(c("Ah 2c 2d 7s 8h"))).toBeNull(); // a pair
  });
});
```
  (`parseCard` импортировать из `./hands`, если его там ещё нет.) В конец `omaha.test.ts`:
```ts
import { omahaLow } from "./omaha";
describe("omahaLow", () => {
  const c = (s: string) => s.split(" ").map(parseCard);
  it("exactly two hole cards and three board cards", () => {
    expect(omahaLow(c("Ah 2c Kd Qs"), c("3d 5s 8h Jc Tc"))!.ranks).toEqual([8, 5, 3, 2, 1]);
    expect(omahaLow(c("Ah Kc Qd Js"), c("2d 3s 4h 5c 8c"))).toBeNull(); // one low card in the hand
    expect(omahaLow(c("Ah 2c 3d 4s"), c("5d 9s Th Jc Qc"))).toBeNull(); // one low card on the board
  });
  it("a paired hand still plays two different low cards", () => {
    expect(omahaLow(c("Ah Ad 2c Ks"), c("4d 6s 7h Jc Tc"))!.ranks).toEqual([7, 6, 4, 2, 1]);
  });
  it("the best of the tries", () => {
    expect(omahaLow(c("Ah 2c 3d 8s"), c("4d 5s 7h Jc Tc"))!.ranks).toEqual([5, 4, 3, 2, 1]);
  });
});
```
- [ ] **Step 2:** `npx vitest run src/lib/learn/razz.test.ts src/lib/learn/omaha.test.ts` → FAIL.
- [ ] **Step 3: реализация** — в `razz.ts`: сделать `lowRank` экспортируемой (`export const lowRank = …`) и добавить:
```ts
/** Eight or better: five cards of distinct ranks, none above 8 (ace = 1), high to low; null when they don't qualify. */
export function lowFive(five: Card[]): LowHand | null {
  const sorted = [...five].sort((a, b) => lowRank(b) - lowRank(a));
  const ranks = sorted.map(lowRank);
  if (ranks[0] > 8 || new Set(ranks).size !== 5) return null;
  return { ranks, cards: sorted };
}
```
  В `omaha.ts`:
```ts
import { compareLow, lowFive, type LowHand } from "./razz";

/** Omaha hi-lo: the best eight-or-better low of exactly two hole cards and three board cards; null when none. */
export function omahaLow(hole: Card[], board: Card[]): LowHand | null {
  let best: LowHand | null = null;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++)
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 5; c++) {
      const low = lowFive([hole[i], hole[j], board[a], board[b], board[c]]);
      if (low && (!best || compareLow(low, best) > 0)) best = low;
    }
  return best;
}
```
  И обновить первую строку-комментарий `omaha.ts`: «the best high hand … and, for hi-lo, the best low».
- [ ] **Step 4:** тесты → PASS. **Step 5:** коммит `api: learn — eight-or-better low for Omaha hi-lo`.

---

## Фаза 2 — шаги в движке

### Task 3: `Graded = { steps }` (старые игры — один шаг `pot`)

**Files:** Modify `quiz-games.ts`, `quiz.ts`, `quiz-games.test.ts`, `quiz.test.ts`.

- [ ] **Step 1: тесты.** В `quiz-games.test.ts` в блоке `grading` заменить обращения `g.winners/g.best/g.reason` на
  `g.steps[0].winners/best/reason` и добавить:
```ts
it("the old games grade in one «pot» step", () => {
  for (const g of ["holdem", "omaha", "short-deck", "razz"] as const)
    expect(GAMES[g].grade(GAMES[g].deals[0]).steps.map((s) => s.key)).toEqual(["pot"]);
});
```
  В `quiz.test.ts` добавить (импорт `answersOf`):
```ts
it("answersOf: one step per deal for hold'em; verifyQuiz takes single answers and arrays alike", () => {
  const q = pickQuiz(Math.random, "holdem");
  expect(q.every((d) => d.steps.length === 1 && d.steps[0].key === "pot" && d.steps[0].answer === d.answer)).toBe(true);
  expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: d.answer })))).toBe(true);
  expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: [d.answer] })))).toBe(true);
  expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: [d.answer, "none"] })))).toBe(false); // a step too many
});
```
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: реализация** в `quiz-games.ts`:
```ts
export type QuizStepKey = "pot" | "first" | "hi" | "lo";
/** What a step lets the player answer (beyond a player): pot and hi — a split; lo — a split or «no low»; first — neither. */
export const STEP_OPTIONS: Record<QuizStepKey, { split: boolean; none: boolean }> = {
  pot: { split: true, none: false },
  first: { split: false, none: false },
  hi: { split: true, none: false },
  lo: { split: true, none: true },
};
export interface GradedStep {
  key: QuizStepKey;
  /** Who takes this step: one index, several (a split), none (no low). */
  winners: number[];
  /** Each player's five (or open cards) for this step; null — no hand for it (no low). */
  best: ({ category: QuizCategory; cards: string[] } | null)[];
  reason: QuizReason;
}
export interface Graded { steps: GradedStep[] }
```
  `gradeHands` и `gradeRazz` возвращают `{ steps: [{ key: "pot", winners, best, reason }] }` (тело без изменений).
  `shape.hole` → `readonly number[]` (`[2]`, `[4]`, `[2]`, `[7]`), а тест формы в `quiz-games.test.ts` —
  `expect(hole).toContain(p.cards.length)` и «у всех трёх одинаковое число карт».
  В `quiz.ts`:
```ts
export type QuizStepAnswer = 0 | 1 | 2 | "split" | "none";
/** Kept for the single-answer callers (hold'em tests, pickQuiz): the first step's answer. */
export type QuizAnswer = 0 | 1 | 2 | "split";
export const stepAnswer = (winners: number[]): QuizStepAnswer =>
  winners.length === 0 ? "none" : winners.length > 1 ? "split" : (winners[0] as 0 | 1 | 2);

export const answersOf = (d: QuizDealSource, game: QuizGame = "holdem"): QuizStepAnswer[] =>
  GAMES[game].grade(d).steps.map((s) => stepAnswer(s.winners));
export function answerOf(d: QuizDealSource, game: QuizGame = "holdem"): QuizAnswer {
  return answersOf(d, game)[0] as QuizAnswer;
}
export const reasonOf = (d: QuizDealSource, game: QuizGame = "holdem"): QuizReason => GAMES[game].grade(d).steps[0].reason;
```
  `QuizDealDto` += `steps: { key: QuizStepKey; answer: QuizStepAnswer; winners: number[]; best: (…|null)[]; reason: QuizReason }[]`;
  `toDto` берёт старые поля из `steps[0]` (`best: g.steps[0].best[i]!`). `verifyQuiz`:
```ts
export function verifyQuiz(answers: { id: string; answer: QuizStepAnswer | QuizStepAnswer[] }[], game: QuizGame = "holdem"): boolean {
  …(проверки как сейчас)…
  return parsed.every(({ p, answer }) => {
    const want = answersOf(transformDeal(p!.base, p!.t), game);
    const got = Array.isArray(answer) ? answer : [answer];
    return got.length === want.length && got.every((a, i) => a === want[i]);
  });
}
```
- [ ] **Step 4:** `npx vitest run src/lib/learn/` → PASS (`quiz.test.ts` и пулы — без других правок).
- [ ] **Step 5:** коммит `api: learn — a deal is graded in steps (one «pot» step for the old games)`.

### Task 4: игра `stud`

**Files:** Modify `quiz-games.ts`, `quiz-deals.ts`, `quiz.ts`; Create `quiz-deals-stud.ts` (пока пустой `[]`);
tests `quiz-games.test.ts`.

- [ ] **Step 1: тесты** в `quiz-games.test.ts` (`deal` из теста кладёт карты как открытые):
```ts
it("stud, third street: the lowest door card brings in; equal ranks — the lower suit", () => {
  const g = GAMES.stud.grade(deal("st99", "", ["5d", "2h", "Kc"])).steps[0];
  expect(g).toMatchObject({ key: "first", winners: [1], reason: { kind: "bringIn", win: "2", lose: "5" } });
  const s = GAMES.stud.grade(deal("st98", "", ["2d", "2c", "Ac"])).steps[0];
  expect(s).toMatchObject({ winners: [1], reason: { kind: "bringInSuit", rank: "2", win: "c", lose: "d" } });
  expect(GAMES.stud.grade(deal("st97", "", ["Ac", "Kd", "Qh"])).steps[0].winners).toEqual([2]); // the ace is high
});
it("stud, later streets: the best open hand acts first", () => {
  const a = GAMES.stud.grade(deal("st96", "", ["3c 3d", "As Kh", "Qd Jd"])).steps[0];
  expect(a).toMatchObject({ winners: [0], reason: { kind: "category", win: "pair", lose: "high_card" } });
  const k = GAMES.stud.grade(deal("st95", "", ["9c 9d Kh", "9s 9h Qd", "2c 5d 7h"])).steps[0];
  expect(k).toMatchObject({ winners: [0], reason: { kind: "up", category: "pair", win: "K", lose: "Q", pos: 2 } });
  expect(k.best[0]).toEqual({ category: "pair", cards: ["9c", "9d", "Kh"] });
});
```
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: реализация.** `QUIZ_GAMES` += `"stud"`; `QuizReason` +=
  `{ kind: "bringIn"; win: string; lose: string }`, `{ kind: "bringInSuit"; rank: string; win: Suit; lose: Suit }`,
  `{ kind: "up"; category: UpCategory; win: string; lose: string; pos: number }`.
```ts
function gradeStud(d: QuizDealSource): Graded {
  const up = d.players.map((p) => p.cards.map(parseCard));
  if (up[0].length === 1) {
    const doors = up.map((cs) => cs[0]);
    const order = [0, 1, 2].sort((a, b) => compareBringIn(doors[b], doors[a]));
    const [w, r] = [doors[order[0]], doors[order[1]]];
    const reason: QuizReason = w.rank === r.rank
      ? { kind: "bringInSuit", rank: rankLabel(w.rank), win: w.suit, lose: r.suit }
      : { kind: "bringIn", win: rankLabel(w.rank), lose: rankLabel(r.rank) };
    return { steps: [{ key: "first", winners: [order[0]], best: doors.map((c) => ({ category: "high_card", cards: [cardKey(c)] })), reason }] };
  }
  const hands = up.map(upHand);
  const w = winnersBy(hands, compareUp);
  if (w.length !== 1) throw new Error(`stud ${d.id}: equal open hands`); // the pool never has them
  const runnerUp = hands.filter((_, i) => i !== w[0]).reduce((a, b) => (compareUp(b, a) > 0 ? b : a));
  const win = hands[w[0]];
  const i = win.groups.findIndex((g, k) => g !== runnerUp.groups[k]);
  const reason: QuizReason = win.category !== runnerUp.category
    ? { kind: "category", win: win.category, lose: runnerUp.category }
    : { kind: "up", category: win.category, win: rankLabel(win.groups[i]), lose: rankLabel(runnerUp.groups[i]), pos: i + 1 };
  return { steps: [{ key: "first", winners: w, best: hands.map((h) => ({ category: h.category, cards: h.cards.map(cardKey) })), reason }] };
}
// GAMES:
stud: { game: "stud", prefix: "st", shape: { hole: [1, 2, 3, 4], board: 0 }, deals: STUD_DEALS, grade: gradeStud },
```
  `quiz-deals.ts`: в комментарии — «stud: only the open cards (1–4; the two down cards are backs on the screen),
  no board, no markers»; добавить
```ts
/** A stud deal: open cards only, rows (no seats on a table): seats 1/2/3, no markers. */
export function studDeal(n: number, level: QuizLevel, ups: [string, string, string]): QuizDealSource {
  const names = NAMES[n % NAMES.length];
  const players = ups.map((u, i) => ({ name: names[i], seat: (i + 1) as 1 | 2 | 3, cards: u.split(" ") })) as QuizDealSource["players"];
  return { id: `st${String(n).padStart(2, "0")}`, level, board: [], players };
}
```
  `pickQuiz` в `quiz.ts`: масти выбирать **до** расчёта победителя — у стада перестановка мастей меняет бринг-ин
  при равных картах:
```ts
// per base deal: suits first, then its answer under them (stud: a remap changes who brings in on equal ranks)
const drawn = pool.map(({ d }) => {
  const suits = randomSuits();
  return { d, suits, answer: answerOf(transformDeal(d, { perm: [0, 1, 2], suits }), game) };
});
```
  и дальше `pickQuiz` работает по `drawn` вместо `POOLS[game].base`, передавая `suits` в `transforms`. `POOLS.base`
  остаётся (им пользуются тесты пулов).
- [ ] **Step 4:** `npx vitest run src/lib/learn/` → PASS (пустой пул стада проходит тест формы).
- [ ] **Step 5:** коммит `api: learn — stud «who acts first» grading`.

### Task 5: игра `omaha-hi-lo`

**Files:** Modify `quiz-games.ts`; Create `quiz-deals-omaha-hi-lo.ts` (пока `[]`); test `quiz-games.test.ts`.

- [ ] **Step 1: тесты**
```ts
it("Omaha hi-lo: hi and lo to different players", () => {
  const g = GAMES["omaha-hi-lo"].grade(deal("o899", "2h 5h 8h Kd Qc", ["Ah 3c Td Js", "Kh Kc 9s 9d", "7s 6c 4d Jh"]));
  expect(g.steps.map((s) => [s.key, s.winners])).toEqual([["hi", [1]], ["lo", [0]]]);
  // hi: Boris, trip kings (Anna has one heart — no flush); lo: Anna 8-5-3-2-A against Vika 8-6-5-4-2
  expect(g.steps[1].reason).toEqual({ kind: "low", win: "5", lose: "6", pos: 2 });
});
it("Omaha hi-lo: no low when the board has two low cards", () => {
  const lo = GAMES["omaha-hi-lo"].grade(deal("o898", "2h 5c Kd Qc Js", ["Ah 3c Td 9s", "Kh Kc 9d 8d", "7s 6c 4d Jh"])).steps[1];
  expect(lo).toMatchObject({ winners: [], reason: { kind: "noLow", why: "board" } });
  expect(lo.best).toEqual([null, null, null]);
});
it("Omaha hi-lo: a shared low is a split", () => {
  const lo = GAMES["omaha-hi-lo"].grade(deal("o897", "3h 6c 7d Kc Js", ["Ah 2c Td 9s", "As 2d Qh Qd", "Kh Kd 8s 8c"])).steps[1];
  expect(lo).toMatchObject({ winners: [0, 1], reason: { kind: "same", category: "low", shared: 2 } });
});
```
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: реализация.** `QUIZ_GAMES` += `"omaha-hi-lo"`; `QuizReason` += `{ kind: "noLow"; why: "board" | "hand" }`
  и `{ kind: "onlyLow" }`. Импорты в `quiz-games.ts`: `omahaLow` из `./omaha`, `lowRank` из `./razz`.
```ts
function lowStep(d: QuizDealSource): GradedStep {
  const board = d.board.map(parseCard);
  const lows = d.players.map((p) => omahaLow(p.cards.map(parseCard), board));
  const best = lows.map((l) => (l ? { category: "low" as const, cards: l.cards.map(cardKey) } : null));
  if (lows.every((l) => !l)) {
    const lowOnBoard = new Set(board.map(lowRank).filter((r) => r <= 8)).size;
    return { key: "lo", winners: [], best, reason: { kind: "noLow", why: lowOnBoard < 3 ? "board" : "hand" } };
  }
  const cmp = (a: LowHand | null, b: LowHand | null) => (a && b ? compareLow(a, b) : a ? 1 : b ? -1 : 0);
  const w = winnersBy(lows, cmp);
  if (w.length > 1) return { key: "lo", winners: w, best, reason: { kind: "same", category: "low", shared: w.length } };
  const win = lows[w[0]]!;
  const others = lows.filter((l, i) => l && i !== w[0]) as LowHand[];
  if (!others.length) return { key: "lo", winners: w, best, reason: { kind: "onlyLow" } };
  const runnerUp = others.reduce((a, b) => (compareLow(b, a) > 0 ? b : a));
  const i = win.ranks.findIndex((r, k) => r !== runnerUp.ranks[k]);
  return { key: "lo", winners: w, best, reason: { kind: "low", win: rankLabel(win.ranks[i]), lose: rankLabel(runnerUp.ranks[i]), pos: i + 1 } };
}
function gradeOmahaHiLo(d: QuizDealSource): Graded {
  const hi = gradeOmaha(d).steps[0];
  return { steps: [{ ...hi, key: "hi" }, lowStep(d)] };
}
// GAMES:
"omaha-hi-lo": { game: "omaha-hi-lo", prefix: "o8", shape: { hole: [4], board: 5 }, deals: OMAHA_HI_LO_DEALS, grade: gradeOmahaHiLo },
```
  Ещё одна причина — `{ kind: "onlyLow" }`: лоу собрал один игрок («Лоу только у Анны.»). Добавить её в тип и тест:
```ts
it("Omaha hi-lo: the only low", () => {
  const lo = GAMES["omaha-hi-lo"].grade(deal("o896", "2h 5c 8d Kc Js", ["Ah 3c Td 9s", "Kh Kd Qh Qd", "Ts Tc 9c 9h"])).steps[1];
  expect(lo).toMatchObject({ winners: [0], reason: { kind: "onlyLow" } });
});
```
  Подписи игроков: у хай-лоу `players[].best` — хай (первый шаг).
- [ ] **Step 4:** → PASS. **Step 5:** коммит `api: learn — Omaha hi-lo grading, hi and lo steps`.

---

## Фаза 3 — пулы

Общие правила пулов (как в #93): 36 раздач, 12 лёгких / 12 средних / 12 сложных; ни одной карты дважды; ответы не
хранятся — тест пула сверяет их с таблицей `GOLDEN`, посчитанной **руками** по комментариям в пуле; у каждой ловушки
в пуле есть раздача, где она решает исход, и тест на это.

### Task 6: пул стада (`quiz-deals-stud.ts`, `quiz-stud.test.ts`)

- 18 раздач третьей улицы (одна открытая карта) и 18 поздних (по 2, 3, 4 открытые — по 6 каждого).
- Третья улица: лёгкие — младшая карта видна сразу (2 против 9 и K); средние — туз среди открытых (кажется младшим,
  на деле старший) и близкие карты (3 против 4); сложные — две равные младшие карты, решает масть (не меньше 6 таких
  раздач, все пары мастей ♣/♦, ♦/♥, ♥/♠, ♣/♠ хотя бы раз).
- Поздние: лёгкие — пара против разномастных старших карт; средние — две пары против пары тузов, тройка против двух
  пар, старшая карта против старшей карты (решает вторая или третья); сложные — равные пары, решает кикер;
  четыре открытые карты одной масти или подряд у проигравшего (ловушка «это не флеш / не стрит»).
- Равных открытых рук нет; на 3-й улице равных карт одной масти быть не может (карта одна).
- Пример: `studDeal(1, E, ["9d", "2h", "Kc"])` — бринг-ин Борис (2), `studDeal(19, E, ["Qs Qd", "As Kh", "7c 4d"])` —
  первой ходит Анна (пара).

- [ ] **Step 1: тест** `quiz-stud.test.ts` по образцу `quiz-razz.test.ts`:
  - ≥ 36 раздач, id `^st\d\d$`, уникальные;
  - 12/12/12 по уровням; 18 с одной открытой картой; по 6 с 2, 3, 4 картами;
  - на поздних улицах `GAMES.stud.grade` не бросает (нет равных рук); `answerOf` ни разу не `"split"`;
  - ловушки: ≥ 6 раздач с причиной `bringInSuit`; ≥ 2 раздачи, где у кого-то открыт туз, а бринг-ин платит
    другой с картой ≥ 10; ≥ 3 с причиной `up` и `pos ≥ 2`; ≥ 2 с четырьмя открытыми одной масти или подряд у
    проигравшего;
  - **ловушки держатся при любой перестановке мастей**: для каждой раздачи и всех 24 перестановок `"shdc"` —
    `reasonOf(transformDeal(d, {perm:[0,1,2], suits}), "stud").kind` тот же, что у базовой;
  - `GOLDEN: Record<string, 0|1|2>` (кто ходит первым, руками) покрывает все раздачи и совпадает с `answerOf`;
  - `pickQuiz(seeded(i), "stud")` × 200: 10 разных базовых раздач, уровни 3/4/3 по порядку, ни одного делёжа,
    каждый игрок ходит первым ≥ 2 раз; `verifyQuiz` верных ответов (одиночных и массивом) — true, с одной ошибкой —
    false.
- [ ] **Step 2:** → FAIL на пустом пуле. **Step 3:** 36 раздач + `GOLDEN`. **Step 4:** → PASS.
- [ ] **Step 5:** коммит `api: learn — stud quiz pool (36 deals)`.

### Task 7: пул хай-лоу (`quiz-deals-omaha-hi-lo.ts`, `quiz-omaha-hi-lo.test.ts`)

- `deal(n, level, board, holes, "o8")` из `quiz-deals.ts`.
- Состав: ≥ 6 раздач «лоу нет» (из них ≥ 3 — `why: "board"`, ≥ 2 — `why: "hand"`); ≥ 4 скупа (хай и лоу у одного);
  ≥ 4 делёжа лоу; ≥ 2 делёжа хая; ≥ 3 «лоу только у одного» (`onlyLow`); остальные — хай и лоу у разных.
- Ловушки (по ≥ 2 раздачи, где ловушка решает лоу): «на столе три низкие, а на руке одна низкая карта»
  (у этого игрока `best[lo] === null`, хотя на руке есть туз); «A-A-2-x на руке» (лоу есть); «пара на столе»
  (низких разных на столе только две → лоу нет); «колесо A-2-3-4-5 — и хай-стрит, и лучший лоу» (скуп).
- Лёгкие — лоу видно сразу, хай очевиден; средние — лоу решает вторая/третья карта, делёж лоу; сложные — ловушки выше.

- [ ] **Step 1: тест** `quiz-omaha-hi-lo.test.ts`:
  - ≥ 36, id `^o8\d\d$`, 12/12/12;
  - доли из «Состава» (через `GAMES["omaha-hi-lo"].grade(d).steps`);
  - ловушки из списка — каждая хотя бы дважды, проверка по картам раздачи;
  - `GOLDEN: Record<string, [hi: 0|1|2|"split", lo: 0|1|2|"split"|"none"]>` руками, покрывает всё, совпадает с
    `answersOf`;
  - `pickQuiz(seeded(i), "omaha-hi-lo")` × 200: 10 разных, уровни по порядку, `steps` из двух; `verifyQuiz`:
    верные массивы — true; верный хай, неверный лоу — false; одиночное значение (только хай) — false.
- [ ] **Step 2:** → FAIL. **Step 3:** 36 раздач + `GOLDEN`. **Step 4:** → PASS.
- [ ] **Step 5:** коммит `api: learn — Omaha hi-lo quiz pool (36 deals)`.

---

## Фаза 4 — API

### Task 8: контракты и `POST /me/quiz`

**Files:** Modify `api/src/contracts/learn.ts`, `api/src/routes/me.ts` (если нужно), `api/src/routes/me.test.ts`.

- [ ] **Step 1: тесты** в `me.test.ts` (по образцу существующих тестов `/me/quiz`, fakePrisma):
  - `POST /me/quiz {game:"omaha-hi-lo", answers: верные массивы}` → `perfect: true, awarded: true`, ключ
    `quiz:omaha-hi-lo:<user>`;
  - то же с одиночными значениями (только хай) → `perfect: false`;
  - `{game:"stud", answers: одиночные верные}` → `perfect: true`;
  - `answer: ["none","none","none"]` (длиннее двух) → 400.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: реализация** — `contracts/learn.ts`:
```ts
export const quizGameSchema = z.enum(["holdem", "omaha", "short-deck", "razz", "stud", "omaha-hi-lo"]);
const upCategory = z.enum(["high_card", "pair", "two_pair", "trips", "quads"]);
// quizReasonSchema += 
  z.object({ kind: z.literal("bringIn"), win: z.string(), lose: z.string() }),
  z.object({ kind: z.literal("bringInSuit"), rank: z.string(), win: z.enum(["s", "h", "d", "c"]), lose: z.enum(["s", "h", "d", "c"]) }),
  z.object({ kind: z.literal("up"), category: upCategory, win: z.string(), lose: z.string(), pos: z.int() }),
  z.object({ kind: z.literal("noLow"), why: z.enum(["board", "hand"]) }),
  z.object({ kind: z.literal("onlyLow") }),
export const quizStepAnswerSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal("split"), z.literal("none")]);
const best = z.object({ category: bestCategory, cards: z.array(z.string()) });
export const quizStepSchema = z.object({
  key: z.enum(["pot", "first", "hi", "lo"]),
  answer: quizStepAnswerSchema,
  winners: z.array(z.int()),
  best: z.array(best.nullable()),
  reason: quizReasonSchema,
});
// quizDealSchema += steps: z.array(quizStepSchema)
/** POST /me/quiz: one answer (a one-step deal, as before) or one per step. */
export const quizRunAnswerSchema = z.union([quizAnswerSchema, z.array(quizStepAnswerSchema).min(1).max(2)]);
```
  В `me.ts` `quizBody.answers[].answer` → `quizRunAnswerSchema`. Шапка-комментарий контрактов: игры и шаги.
- [ ] **Step 4:** `npm run contracts && npx vitest run && npx tsc --noEmit` → PASS.
- [ ] **Step 5:** коммит `api: quiz steps in the contract; POST /me/quiz takes an answer per step`.

---

## Фаза 5 — web

### Task 9: данные — игры, прогон по шагам

**Files:** Modify `web/src/lib/learn/quiz-games.ts`, `quiz-state.ts`, `quiz-state.test.ts`.

- [ ] **Step 1: тесты** `quiz-state.test.ts`:
  - прогон хай-лоу: `answer` → остаётся `question`, `picked` = `[1]`; второй `answer` → `reveal`, результат — оба
    шага верны; `back` на втором шаге возвращает `picked` к `[]`;
  - одношаговая игра — как раньше (один `answer` → `reveal`);
  - `takePendingRun` принимает и старые одиночные ответы, и массивы (`[1, "none"]`); мусор — null.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: реализация.** `quiz-games.ts`: `QUIZ_GAMES` += `"stud", "omaha-hi-lo"`; `QUIZ_RULES` —
  `stud: "/learn/seven-card-stud"`, `"omaha-hi-lo": "/learn/omaha-hi-lo"`; `QUIZ_LINKS` — `stud:
  ["seven-card-stud", "razz"]`, `"omaha-hi-lo": ["omaha-hi-lo", "omaha"]`; `STEP_OPTIONS` — копия api.
  `quiz-state.ts`:
```ts
export type StepAnswer = QuizDeal["steps"][number]["answer"];
export type Answer = StepAnswer[];
export interface QuizState {
  deals: { id: string; answer: Answer }[];   // the right answer per step
  index: number;
  phase: "question" | "reveal" | "done";
  picked: StepAnswer[];                      // this deal's answers so far
  results: boolean[];
  answers: { id: string; answer: Answer }[];
}
export type QuizAction = { type: "answer"; answer: StepAnswer } | { type: "back" } | { type: "next" };
// answer: push to picked; when picked has every step → reveal, result = every step equal
// back: in question with picked non-empty → drop the last
```
  `initQuiz(deals.map(d => ({ id: d.id, answer: d.steps.map(s => s.answer) })))`. `takePendingRun`: ответ —
  одиночное значение или массив из 1–2 значений из `0,1,2,"split","none"`.
- [ ] **Step 4:** `npx vitest run src/lib/learn && npx tsc --noEmit` — tsc покажет все места со старым `Answer`
  (их чинит Task 11). **Step 5:** коммит `web: quiz runs answer per step`.

### Task 10: причины и тексты

**Files:** Modify `web/src/lib/learn/quiz-reason.ts` (+test), `web/messages/ru.json`, `web/messages/en.json`.

- [ ] **Step 1: тест** `quiz-reason.test.ts` — по одному случаю на новый вид:
  - `{kind:"bringIn", win:"2", lose:"5"}` → «Младшая открытая карта — двойка: 2 против 5.»
  - `{kind:"bringInSuit", rank:"2", win:"c", lose:"d"}` → «Двойки у обоих — решает масть: ♣ младше ♦.»
  - `{kind:"category", win:"pair", lose:"high_card"}` → прежний текст («Пара сильнее, чем старшая карта.»)
  - `{kind:"up", category:"pair", win:"K", lose:"Q", pos:2}` → «Пары равны — решает кикер: K против Q.»;
    `pos:1` → «Пара старше: K против Q.»; `category:"high_card", pos:1` → «Старшая карта: A против K.»
  - `{kind:"noLow", why:"board"}` → «Лоу нет: на столе меньше трёх разных карт до восьмёрки.»;
    `why:"hand"` → «Лоу нет: ни у кого двух разных карт до восьмёрки на руке.»
  - `{kind:"onlyLow"}` → «Лоу собрал только один игрок.»
  - лоу хай-лоу — прежний `low` («Ниже лоу …» — см. Step 3).
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** `reasonText` — новые `case`; `learn.quiz.reason` в ru/en: `bringIn`, `bringInSuit` (масть
  символом), `up` (ICU `select` по `pos` и `category`), `noLow` (`select` по `why`), `onlyLow`. В `low` для хай-лоу
  для хай-лоу — свой ключ `lowHalf`: «Ниже лоу с семёркой во главе: 7 против 8.»; сигнатура
  `reasonText(t, r, locale, step: QuizStepKey = "pot")`, для `step === "lo"` и `kind: "low"` берётся `lowHalf`). EN — те же смыслы: «Lowest door card — a deuce: 2 vs 5.»,
  «Deuces both — the suit decides: ♣ is lower than ♦.», «Pairs are equal — the kicker decides: K vs Q.»,
  «No low: fewer than three different cards eight or lower on the board.», «Only one player made a low.».
- [ ] **Step 4:** → PASS. **Step 5:** коммит `web: quiz reasons for stud and Omaha hi-lo`.

### Task 11: стол стада и карты после ответа

**Files:** Modify `razz-rows.tsx`, `deal-table.tsx`, `web/src/lib/learn/quiz-cards.ts` (+test).

- [ ] **Step 1: тест** `quiz-cards.test.ts`:
  - стад, после ответа: у ходящего первым карты из `best.cards` — `win`, остальные его открытые — обычные; у
    других — без изменений; на 3-й улице `win` — его единственная открытая;
  - хай-лоу: стол и руки — как у Омахи по шагу `hi` (две карты руки победителя хая подсвечены, две другие `dim`).
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: реализация.**
  - `quiz-cards.ts`: `dealCards(game, deal, reveal)` — ветка `stud` (как выше) и `omaha-hi-lo` ⇒ та же ветка, что
    `omaha` (по `deal.steps[0]`); `lowLabel` без изменений.
  - `razz-rows.tsx`: `RazzRow += { down?: number }` — перед картами ряда `down` рубашек (`PlayingCard code="xx"`);
    подпись `low` переименовать в `label` (у разза — лоу, у стада — «бринг-ин» / «пара девяток»). Комментарий
    шапки: «Razz and stud rows».
  - `deal-table.tsx`: `game === "razz" || game === "stud"` → `RazzRows`; у стада `street` — `t("quiz.streetN",
    { n: 2 + deal.players[0].cards.length })` («3-я улица»), `down: 2`, `label` после ответа —
    3-я улица: `t("quiz.bringInLabel")` только у ходящего первым; поздние — `t(\`hand.${best.category}\`)` + ранги
    группы («пара девяток» — ключ `quiz.upLabel` с `select` по категории). `fan` для `omaha-hi-lo` — как у Омахи.
  - сообщения `quiz.streetN`, `quiz.bringInLabel`, `quiz.upLabel` (ru/en).
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → тесты PASS (tsc ещё может ругаться на deal-screen — Task 12).
- [ ] **Step 5:** коммит `web: stud rows with backs; card states for stud and hi-lo`.

### Task 12: экран раздачи по шагам, итоги

**Files:** Create `web/src/lib/learn/quiz-result.ts` (+`quiz-result.test.ts`) — `resultHead` переезжает сюда из
`deal-screen.tsx`; Modify `deal-screen.tsx`, `quiz-view.tsx`, `quiz-done.tsx`.

- [ ] **Step 1: тест** `resultHead`:
  - одношаговая игра — прежние строки;
  - стад: «Верно — первым ходит Борис» / «Мимо — первым ходит Борис»;
  - хай-лоу: «Верно: хай — Борис, лоу — Вика»; «Мимо: хай верно, лоу — Анна»; «Мимо: лоу верно, хай — делят»;
    «Мимо: хай — Борис, лоу нет».
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: реализация.**
  - `resultHead(t, deal, picked: StepAnswer[], locale)` — по шагам: ключи `quiz.correctFirst`, `quiz.wrongFirst`,
    `quiz.hiLo` (ICU: `right` = `all|hi|lo|none`, `hi`, `lo` — имя / «делят» / «лоу нет»).
  - Панель ответов: шаг `step = deal.steps[picked.length]`; заголовок шага над вариантами для многошаговой игры
    (`quiz.steps.hi` «Кто берёт хай?», `quiz.steps.lo` «Кто берёт лоу?»); варианты — игроки + «Делят» если
    `STEP_OPTIONS[step.key].split`, + «Лоу нет» если `.none`. На втором шаге — плашка «Хай: Борис ✎» (кнопка,
    `onBack` → `dispatch({type:"back"})`). Короткие экраны (`short`): сетка 4–5 колонок, как сейчас 4.
  - «Почему»: для каждого шага блок (для одношаговой игры без подзаголовка — как сейчас); у шага `lo` строки
    игроков без лоу — «лоу нет»; подпись «ваш ответ: …» у шага, где ошиблись.
  - `quiz-view.tsx`: `onAnswer`, `onBack`; `picked` в разборе — `s.answers[review].answer`.
  - `quiz-done.tsx`: «Где ошиблись» — строка правильного исхода через `resultHead`-логику (для хай-лоу обе половины);
    карты-чипы: стад — карты ходящего первым, хай-лоу — две карты руки победителя хая.
  - вопросы игр: `quiz.games.stud.ask` «Кто ходит первым?», `quiz.games.omaha-hi-lo.ask` «Кто что забирает?».
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit && npm run lint` → PASS.
- [ ] **Step 5:** коммит `web: quiz answer bar by steps; stud and hi-lo results`.

### Task 13: хаб, страницы, баннеры, sitemap

**Files:** Modify `app/[locale]/learn/quiz/page.tsx`, `web/messages/{ru,en}.json`,
`web/src/content/learn/{ru,en}/{seven-card-stud,omaha-hi-lo}.ts`, `web/src/lib/sitemap.ts` (+test).

- [ ] **Step 1: тесты** — `sitemap.test.ts`: `/learn/quiz/stud` и `/learn/quiz/omaha-hi-lo` в обеих локалях; тест
  баннеров (как в #93): у `seven-card-stud` и `omaha-hi-lo` в ru и en `quizBanner.href` — свой квиз.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3: реализация.**
  - `CARD_ART`: `stud` — фон `--tile-brown`/`--tile-brown-lo`, карты `["Kd", "Kc", "7s"]`; `omaha-hi-lo` — фон
    `--tile-blue`/`--tile-blue-lo` (родня Омахи), карты `["As", "2d", "Kh", "Ks"]`. Сетка хаба — `md:grid-cols-2`
    как сейчас, шесть карточек встают в 3 ряда.
  - `messages`: `learn.quiz.games.stud.*` и `learn.quiz.games.omaha-hi-lo.*` (`name`, `title`, `question`, `ask`,
    `questionHint`, `revealHint`, `hub`, `seoTitle`, `description`, `introTitle`, `intro`, `rulesLink`, `scoreTry`)
    — тексты из спецификации («Что видит пользователь»), ru и en; `learn.quiz.links` — подписи новых ссылок;
    `learn.quiz.hub.lead` — «Раздачи на вскрытии по шести играм…» и `seoTitle`/`description` хаба с шестью играми.
  - контент: в `seven-card-stud.ts` и `omaha-hi-lo.ts` (ru, en) — `{ t: "quizBanner", href: "/learn/quiz/stud" }`
    и `"/learn/quiz/omaha-hi-lo"`.
  - `sitemap.ts`: адреса берутся из `QUIZ_GAMES` сами; `QUIZ_UPDATED` → дата коммита.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit && npm run lint` → PASS.
- [ ] **Step 5:** коммит `web: stud and Omaha hi-lo on the quiz hub, banners, sitemap`.

### Task 14: проверка в браузере

- [ ] Поднять api и web из worktree (api 4100, web 3100) — как в #93: `FRONTEND_URL=http://127.0.0.1:3100`,
  временно `allowedDevOrigins: ["127.0.0.1"]` в `next.config.ts` (не коммитить), работать на `127.0.0.1:3100`
  (cookie localhost владельца не трогаем).
- [ ] Ноутбук 1728×723 и телефон 390 (фрейм на той же странице, временно `'self'` в `frame-src`): хаб; полный
  прогон стада и хай-лоу с намеренными ошибками; ряды стада с рубашками и подписями; двухшаговая панель (хай → лоу,
  «Хай: Борис ✎» → назад); разбор (два блока «Почему»); итог; повтор.
- [ ] Тестовым пользователем (подписанный cookie сессии для `quizcheck-…`): 10/10 в обеих играх → +10 за каждую,
  «✓ 10/10» на хабе.
- [ ] Исправить найденное отдельными коммитами `web: stud and hi-lo quizzes — fixes from the browser check`.
- [ ] Откатить временные правки `next.config.ts`; удалить тестового пользователя из локальной базы
  (`delete from "User" where "googleId"='quizcheck-…'`, связанные записи удалятся каскадом); остановить серверы.

---

## Самопроверка плана (сделана)

- Покрытие спецификации: хаб и адреса — T13; стад (правила, ряды, причины, ловушки) — T1, T4, T6, T10, T11;
  хай-лоу (лоу, «лоу нет», два шага, разбор) — T2, T5, T7, T10, T12; шаги и обратная совместимость — T3, T8, T9;
  очки и «Микс-игрок» — без кода (`countMixPlayer` считает все записи QUIZ), проверка — T8 и T14; баннеры — T13;
  тесты и браузер — в каждой задаче и T14.
- Добавлено к спецификации: причина `onlyLow` (лоу у одного игрока — сравнивать не с кем); варианты шага не в API
  (`STEP_OPTIONS`); у стада в данных только открытые карты; `pickQuiz` выбирает масти до победителя.
- Имена согласованы: `upHand`, `compareUp`, `compareBringIn`, `lowFive`, `omahaLow`, `GradedStep`, `STEP_OPTIONS`,
  `QuizStepKey`, `QuizStepAnswer`, `answersOf`, `stepAnswer`, `studDeal`, `quizStepSchema`, `quizRunAnswerSchema`.
