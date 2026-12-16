# Инструменты: калькулятор эквити и ICM — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** две страницы «Обучения» — `/learn/tools/equity` (холдем, PLO4, PLO5, до 9 рук) и `/learn/tools/icm`
(2–9 игроков), всё считается в браузере.

**Architecture:** чистая логика в `web/src/lib/learn/tools/` (карты, оценщик рук, эквити, ICM, состояние экранов,
URL) — покрыта тестами vitest. Эквити считается в Web Worker (`equity.worker.ts`) через хук `useEquity`; ICM —
синхронно. UI — клиентские компоненты в `web/src/components/learn/tools/`, страницы — серверные обёртки с
метаданными, JSON-LD и FAQ. API не меняется.

**Tech Stack:** Next.js 16 App Router, next-intl, Tailwind v4, base-ui (Sheet), vitest (environment `node`).

**Spec:** `docs/superpowers/specs/2026-12-14-poker-tools-equity-icm-design.md`.

**Макеты:** Doop «PokerLife — Redesign» (`xokAQoqFkI`), страница «Обучение»: «калькулятор эквити (desktop /
mobile)», «калькулятор эквити, Омаха (desktop / mobile)», «ICM-калькулятор (desktop / mobile)»; компоненты
EquityRow, DeckCell, IcmRow, IcmRowCompact (в Doop у них прописан путь в коде).

---

## Правила работы

- Рабочая копия `/Users/aleks/Documents/PokerLife` всегда на `main` (по ней ходят запуски редакции). Вся работа — в
  worktree: `git worktree add ../PokerLife-tools -b feat/poker-tools main`, дальше всё в `/Users/aleks/Documents/PokerLife-tools`.
  Зависимости: `cd web && npm ci`.
- Не трогать `.env*`, API и миграции — их в плане нет.
- Каждый коммит заканчивается пустой строкой и `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Файлы
  добавлять по имени.
- Проверки: после каждой задачи — `cd web && npx vitest run <файл>`; в конце фаз — `npx vitest run && npx tsc --noEmit && npm run lint`.
- Карты везде — строковые коды как в `web/src/lib/learn/cards.ts` (`"As"`, `"Td"`); внутри оценщика — числа 0..51.

## Файлы

**Логика (`web/src/lib/learn/tools/`)**
- `deck.ts` — коды ↔ индексы, колода, проверка кода.
- `rng.ts` — `mulberry32(seed)` для воспроизводимых тестов и `Math.random` в проде.
- `eval.ts` — `evaluate(cards)` (5–7 карт), `handValue(game, hole, board)`, `categoryOf(value)`.
- `games.ts` — `Game`, `GAMES`, `HOLE`, `SEATS`, `evalWeight(game)`.
- `equity.ts` — `equityExact`, `equitySample`, `newTally`, `toResult`, `maxStdErr`, `planMode`.
- `equity-state.ts` — состояние экрана эквити: редьюсер, `calcInput`.
- `icm.ts` — `icm`, `chipChop`.
- `icm-state.ts` — состояние экрана ICM: пресеты, `parseAmount`, `splitPaste`, `icmView`.
- `url.ts` — `equityToQuery/equityFromQuery`, `icmToQuery/icmFromQuery`.
- `term-tools.ts` — какой термин глоссария ведёт на какой инструмент.
- `equity.worker.ts`, `use-equity.ts` — расчёт в воркере.
- Тесты: `eval.test.ts`, `equity.test.ts`, `equity-state.test.ts`, `icm.test.ts`, `icm-state.test.ts`, `url.test.ts`, `term-tools.test.ts`.

**UI (`web/src/components/learn/tools/`)**
- `equity-row.tsx`, `deck-picker.tsx`, `equity-table.tsx`, `equity-view.tsx`, `icm-row.tsx`, `icm-view.tsx`, `tool-banner.tsx`.

**Страницы и прочее**
- Create `web/src/app/[locale]/learn/tools/equity/page.tsx`, `web/src/app/[locale]/learn/tools/icm/page.tsx`.
- Modify `web/src/app/[locale]/learn/page.tsx` (секция «Инструменты»), `web/src/components/learn/term-view.tsx`
  (баннер инструмента), `web/src/lib/sitemap.ts` (+тест), `web/messages/ru.json`, `web/messages/en.json`.

---

## Фаза 1. Логика

### Task 1: Колода, игры, генератор случайных чисел

**Files:**
- Create: `web/src/lib/learn/tools/deck.ts`, `web/src/lib/learn/tools/games.ts`, `web/src/lib/learn/tools/rng.ts`
- Test: `web/src/lib/learn/tools/deck.test.ts`

- [ ] **Step 1: Тест**

```ts
// web/src/lib/learn/tools/deck.test.ts
import { describe, expect, it } from "vitest";
import { DECK, codeOf, indexOf, isCode } from "./deck";
import { mulberry32 } from "./rng";

describe("deck", () => {
  it("has 52 distinct codes, index ↔ code round-trips", () => {
    expect(DECK).toHaveLength(52);
    expect(new Set(DECK).size).toBe(52);
    for (const c of DECK) expect(codeOf(indexOf(c))).toBe(c);
  });
  it("index = rank*4 + suit, ranks 2..A = 0..12, suits s h d c", () => {
    expect(indexOf("2s")).toBe(0);
    expect(indexOf("2c")).toBe(3);
    expect(indexOf("As")).toBe(48);
    expect(indexOf("Td")).toBe(8 * 4 + 2);
  });
  it("validates codes", () => {
    expect(isCode("Ah")).toBe(true);
    expect(isCode("10h")).toBe(false);
    expect(isCode("Ax")).toBe(false);
    expect(isCode("xx")).toBe(false);
  });
  it("mulberry32 is deterministic and in [0,1)", () => {
    const a = mulberry32(7), b = mulberry32(7);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
```

- [ ] **Step 2: Запустить — падает** (`npx vitest run src/lib/learn/tools/deck.test.ts`: модулей нет).

- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/tools/deck.ts — card codes ("As", "Td") ↔ indexes 0..51 (rank*4 + suit; 2..A = 0..12, s h d c).
export const RANKS = "23456789TJQKA";
export const SUITS = "shdc";
export const DECK: readonly string[] = Array.from({ length: 52 }, (_, i) => RANKS[i >> 2] + SUITS[i & 3]);
const INDEX = new Map(DECK.map((c, i) => [c, i]));

export const isCode = (s: string) => INDEX.has(s);
export function indexOf(code: string): number {
  const i = INDEX.get(code);
  if (i === undefined) throw new Error(`bad card code ${code}`);
  return i;
}
export const codeOf = (i: number) => DECK[i];
```

```ts
// web/src/lib/learn/tools/games.ts — the equity calculator's games.
export type Game = "nlh" | "plo4" | "plo5";
export const GAMES: readonly Game[] = ["nlh", "plo4", "plo5"];
export const isGame = (s: string | null | undefined): s is Game => !!s && (GAMES as readonly string[]).includes(s);
/** Hole cards per hand. */
export const HOLE: Record<Game, number> = { nlh: 2, plo4: 4, plo5: 5 };
export const SEATS = 9;
/** 5-card evaluations per hand per board: holdem 1 (one 7-card pass), Omaha C(4,2)·C(5,3)=60, PLO5 C(5,2)·10=100. */
export const evalWeight = (g: Game) => (g === "nlh" ? 1 : g === "plo4" ? 60 : 100);
```

```ts
// web/src/lib/learn/tools/rng.ts — seeded PRNG (tests, reproducible runs); production passes Math.random.
export type Rng = () => number;
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

- [ ] **Step 4: Запустить — проходит.**
- [ ] **Step 5: Commit** — `git add web/src/lib/learn/tools/{deck,games,rng}.ts web/src/lib/learn/tools/deck.test.ts && git commit -m "web(tools): deck, games, seeded rng"`

### Task 2: Оценщик рук

**Files:**
- Create: `web/src/lib/learn/tools/eval.ts`
- Test: `web/src/lib/learn/tools/eval.test.ts`

Значение руки — одно число: `категория·16⁵ + 5 «кикеров»·16ⁱ` (ранги 0..12). Больше — сильнее, равные — делёж.
Оценщик не перебирает 21 сочетание 7 карт: считает количества по рангам и маски по мастям за один проход.

- [ ] **Step 1: Тест**

```ts
// web/src/lib/learn/tools/eval.test.ts
import { describe, expect, it } from "vitest";
import { indexOf } from "./deck";
import { CATEGORY, categoryOf, evaluate, handValue } from "./eval";
import { mulberry32 } from "./rng";

const v = (s: string) => evaluate(s.split(" ").map(indexOf));
const cat = (s: string) => categoryOf(v(s));

describe("evaluate", () => {
  it("finds every category", () => {
    expect(cat("As Ks Qs Js Ts")).toBe(CATEGORY.straight_flush);
    expect(cat("9c 9d 9h 9s 2d")).toBe(CATEGORY.quads);
    expect(cat("9c 9d 9h 2s 2d")).toBe(CATEGORY.full_house);
    expect(cat("Ah 9h 7h 4h 2h")).toBe(CATEGORY.flush);
    expect(cat("9c 8d 7h 6s 5d")).toBe(CATEGORY.straight);
    expect(cat("9c 9d 9h 6s 5d")).toBe(CATEGORY.trips);
    expect(cat("9c 9d 6h 6s 5d")).toBe(CATEGORY.two_pair);
    expect(cat("9c 9d 7h 6s 5d")).toBe(CATEGORY.pair);
    expect(cat("Kc 9d 7h 6s 4d")).toBe(CATEGORY.high);
  });
  it("wheel is the lowest straight and straight flush", () => {
    expect(cat("Ac 2d 3h 4s 5d")).toBe(CATEGORY.straight);
    expect(v("Ac 2d 3h 4s 5d")).toBeLessThan(v("2c 3d 4h 5s 6d"));
    expect(cat("Ah 2h 3h 4h 5h")).toBe(CATEGORY.straight_flush);
  });
  it("kickers decide, equal hands tie", () => {
    expect(v("Ac Ad Kh 7s 2d")).toBeGreaterThan(v("Ah As Qh 7c 2c"));
    expect(v("Ac Ad Kh 7s 2d")).toBe(v("Ah As Kd 7c 2c"));
    expect(v("9c 9d 6h 6s Ad")).toBeGreaterThan(v("9h 9s 6d 6c Kd"));
  });
  it("7 cards: best five", () => {
    expect(cat("Ah Kh 2h 5h 9c Td 7h")).toBe(CATEGORY.flush);
    expect(cat("9c 9d 9h 6s 6d 6c 2d")).toBe(CATEGORY.full_house); // two trips → nines full of sixes
    expect(v("9c 9d 9h 6s 6d 6c 2d")).toBe(v("9c 9d 9h 6s 6d 4c 2d"));
    expect(v("9c 9d 6h 6s 4d 4c Ad")).toBe(v("9c 9d 6h 6s Ad 2c 3d")); // third pair is not the kicker over an ace
    expect(cat("Ac Kc Qd Jh Ts 9c 2d")).toBe(CATEGORY.straight);
  });
});

describe("handValue", () => {
  const h = (s: string) => s.split(" ").map(indexOf);
  it("Omaha: exactly two from the hand and three from the board", () => {
    // one heart in hand: no flush
    expect(categoryOf(handValue("plo4", h("Ah Kc 7d 2s"), h("Qh 9h 5h 3h 8c")))).not.toBe(CATEGORY.flush);
    // four to a straight on the board need two connecting cards in hand
    expect(categoryOf(handValue("plo4", h("Ac Ad 2c 3d"), h("9h Ts Jd Qc 4s")))).toBe(CATEGORY.pair);
    // trips in hand play only as a pair
    expect(categoryOf(handValue("plo4", h("Kc Kd Kh 2s"), h("9h 7s 4d 3c 2d")))).toBe(CATEGORY.two_pair);
    expect(categoryOf(handValue("plo5", h("Ah 2h Kc Qd 7s"), h("Qh 9h 5h 3c 8c")))).toBe(CATEGORY.flush);
  });
  it("holdem: hole + board as seven cards", () => {
    expect(handValue("nlh", h("Ah Kh"), h("Qh Jh Th 2c 3d"))).toBe(evaluate(h("Ah Kh Qh Jh Th")));
  });
  it("matches a brute-force 5-of-7 search on random hands", () => {
    const rnd = mulberry32(42);
    for (let n = 0; n < 3000; n++) {
      const deck = Array.from({ length: 52 }, (_, i) => i);
      for (let i = 51; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      const seven = deck.slice(0, 7);
      let best = -1;
      for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) best = Math.max(best, evaluate(seven.filter((_, k) => k !== a && k !== b)));
      expect(evaluate(seven)).toBe(best);
    }
  });
});
```

- [ ] **Step 2: Запустить — падает.**

- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/tools/eval.ts — fast 5–7 card poker hand values for the equity calculator (runs in a worker,
// millions of times): one pass for rank counts and per-suit rank masks, no objects in the hot path.
// value = category·16^5 + up to five ranks (0..12, 2..A) as base-16 digits; bigger wins, equal splits.
import type { Game } from "./games";

export const CATEGORY = { high: 0, pair: 1, two_pair: 2, trips: 3, straight: 4, flush: 5, full_house: 6, quads: 7, straight_flush: 8 } as const;
/** Category index → key in messages `learn.hand`. */
export const CATEGORY_KEYS = ["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush"] as const;
const B5 = 16 ** 5;
export const categoryOf = (value: number) => Math.floor(value / B5);

function pack(cat: number, ranks: number[]): number {
  let v = cat;
  for (let i = 0; i < 5; i++) v = v * 16 + (ranks[i] ?? 0);
  return v;
}
const WHEEL = (1 << 12) | 0b1111;
function straightHigh(mask: number): number {
  for (let h = 12; h >= 4; h--) if (((mask >> (h - 4)) & 31) === 31) return h;
  return (mask & WHEEL) === WHEEL ? 3 : -1;
}
function top(mask: number, n: number): number[] {
  const out: number[] = [];
  for (let r = 12; r >= 0 && out.length < n; r--) if ((mask >> r) & 1) out.push(r);
  return out;
}
const bits = (m: number) => {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
};

const counts = new Int8Array(13);
const suits = new Int32Array(4);

/** Value of the best five of 5–7 cards (indexes 0..51). */
export function evaluate(cards: ArrayLike<number>): number {
  counts.fill(0);
  suits.fill(0);
  let mask = 0;
  for (let i = 0; i < cards.length; i++) {
    const r = cards[i] >> 2;
    counts[r]++;
    suits[cards[i] & 3] |= 1 << r;
    mask |= 1 << r;
  }
  let flush = -1;
  for (let s = 0; s < 4; s++)
    if (bits(suits[s]) >= 5) {
      const sh = straightHigh(suits[s]);
      if (sh >= 0) return pack(CATEGORY.straight_flush, [sh]);
      flush = pack(CATEGORY.flush, top(suits[s], 5));
    }
  let quad = -1;
  const trips: number[] = [];
  const pairs: number[] = [];
  for (let r = 12; r >= 0; r--) {
    if (counts[r] === 4) quad = r;
    else if (counts[r] === 3) trips.push(r);
    else if (counts[r] === 2) pairs.push(r);
  }
  if (quad >= 0) return pack(CATEGORY.quads, [quad, ...top(mask & ~(1 << quad), 1)]);
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const pair = Math.max(trips[1] ?? -1, pairs[0] ?? -1);
    return pack(CATEGORY.full_house, [trips[0], pair]);
  }
  if (flush >= 0) return flush;
  const sh = straightHigh(mask);
  if (sh >= 0) return pack(CATEGORY.straight, [sh]);
  if (trips.length) return pack(CATEGORY.trips, [trips[0], ...top(mask & ~(1 << trips[0]), 2)]);
  if (pairs.length >= 2) {
    const [a, b] = pairs;
    return pack(CATEGORY.two_pair, [a, b, ...top(mask & ~(1 << a) & ~(1 << b), 1)]);
  }
  if (pairs.length) return pack(CATEGORY.pair, [pairs[0], ...top(mask & ~(1 << pairs[0]), 3)]);
  return pack(CATEGORY.high, top(mask, 5));
}

const five = new Int32Array(5);
const seven = new Int32Array(7);

/** A hand's value on a full board: holdem — best of 7; Omaha — best of «2 from the hand + 3 from the board». */
export function handValue(game: Game, hole: ArrayLike<number>, board: ArrayLike<number>): number {
  if (game === "nlh") {
    for (let i = 0; i < hole.length; i++) seven[i] = hole[i];
    for (let i = 0; i < board.length; i++) seven[hole.length + i] = board[i];
    return evaluate(seven.subarray(0, hole.length + board.length));
  }
  let best = -1;
  for (let a = 0; a < hole.length; a++)
    for (let b = a + 1; b < hole.length; b++)
      for (let c = 0; c < board.length; c++)
        for (let d = c + 1; d < board.length; d++)
          for (let e = d + 1; e < board.length; e++) {
            five[0] = hole[a]; five[1] = hole[b]; five[2] = board[c]; five[3] = board[d]; five[4] = board[e];
            const v = evaluate(five);
            if (v > best) best = v;
          }
  return best;
}
```

- [ ] **Step 4: Запустить — проходит.** Если падает «matches a brute-force…», ошибка в ветках `evaluate` — чинить их, не тест.
- [ ] **Step 5: Commit** — `git commit -m "web(tools): fast hand evaluator for holdem and Omaha"` (файлы по имени).

### Task 3: Эквити — точно и симуляцией

**Files:**
- Create: `web/src/lib/learn/tools/equity.ts`
- Test: `web/src/lib/learn/tools/equity.test.ts`

Закреплённые значения посчитаны независимым переборщиком (Python) при подготовке спеки.

- [ ] **Step 1: Тест**

```ts
// web/src/lib/learn/tools/equity.test.ts
import { describe, expect, it } from "vitest";
import { indexOf } from "./deck";
import { EXACT_LIMIT, equityExact, equitySample, maxStdErr, newTally, planMode, toResult } from "./equity";
import { mulberry32 } from "./rng";

const cards = (s: string) => (s ? s.split(" ").map(indexOf) : []);
const hands = (...hs: string[]) => hs.map(cards);

const NLH_FLOP = {
  hands: hands("As Ks", "Qh Qd", "Jc Tc", "9d 9s", "Ah 5h", "8s 7s", "Kd Qc", "6c 6d"),
  board: cards("Kh Ts 4s"),
  equity: [0.608, 0.0161, 0.1288, 0.0777, 0.0739, 0.0341, 0.0161, 0.0455],
  win: [0.6004, 0.0095, 0.1288, 0.0777, 0.0739, 0.0341, 0.0019, 0.0455],
  tie: [0.0152, 0.0133, 0, 0, 0, 0, 0.0284, 0],
};
const PLO_FLOP = {
  hands: hands("As Ad Kh Qh", "Jc Tc 9d 8d", "Ks Kc 7h 6h", "Qs Js Td 9h", "Ah 5c 4c 3d", "8s 8c 2h 2d"),
  board: cards("Kd 9s 5h"),
  equity: [0.0867, 0.1217, 0.4467, 0.2817, 0.06, 0.0033],
  tie: [0, 0.13, 0, 0.13, 0, 0],
};

describe("equityExact", () => {
  it("holdem, 8 hands on the flop (528 turn+river)", () => {
    const r = equityExact("nlh", NLH_FLOP.hands, NLH_FLOP.board);
    expect(r.samples).toBe(528);
    expect(r.mode).toBe("exact");
    r.rows.forEach((row, i) => {
      expect(row.equity).toBeCloseTo(NLH_FLOP.equity[i], 3);
      expect(row.win).toBeCloseTo(NLH_FLOP.win[i], 3);
      expect(row.tie).toBeCloseTo(NLH_FLOP.tie[i], 3);
    });
    expect(r.rows.reduce((s, x) => s + x.equity, 0)).toBeCloseTo(1, 9);
  });
  it("PLO4, 6 hands on the flop (300 turn+river)", () => {
    const r = equityExact("plo4", PLO_FLOP.hands, PLO_FLOP.board);
    expect(r.samples).toBe(300);
    r.rows.forEach((row, i) => {
      expect(row.equity).toBeCloseTo(PLO_FLOP.equity[i], 3);
      expect(row.tie).toBeCloseTo(PLO_FLOP.tie[i], 3);
    });
  });
  it("turn: flush + overcards vs a pair is 15 outs of 44", () => {
    const r = equityExact("nlh", hands("Ah Kh", "7c 7d"), cards("2h 5h 9c Td"));
    expect(r.samples).toBe(44);
    expect(r.rows[0].equity).toBeCloseTo(15 / 44, 9);
  });
  it("full board: one board, the winner gets 1", () => {
    const r = equityExact("nlh", hands("Ah Kh", "7c 7d"), cards("2h 5h 9c Td 3h"));
    expect(r.samples).toBe(1);
    expect(r.rows.map((x) => x.equity)).toEqual([1, 0]);
  });
  it("split pot gives each tied hand an equal share", () => {
    const r = equityExact("nlh", hands("2c 3d", "2d 3c"), cards("As Ks Qs Js 9d"));
    expect(r.rows.map((x) => x.equity)).toEqual([0.5, 0.5]);
    expect(r.rows[0].tie).toBe(1);
  });
});

describe("equitySample", () => {
  it("converges to the exact answer (seeded)", () => {
    const t = newTally(NLH_FLOP.hands.length);
    equitySample("nlh", NLH_FLOP.hands, NLH_FLOP.board, 60_000, mulberry32(1), t);
    const r = toResult(t, "sim");
    r.rows.forEach((row, i) => expect(Math.abs(row.equity - NLH_FLOP.equity[i])).toBeLessThan(0.005));
    expect(maxStdErr(r)).toBeLessThan(0.005);
  });
  it("samples accumulate across batches", () => {
    const t = newTally(2);
    equitySample("nlh", hands("As Ad", "Kc Kd"), [], 1000, mulberry32(2), t);
    equitySample("nlh", hands("As Ad", "Kc Kd"), [], 1000, mulberry32(3), t);
    expect(t.total).toBe(2000);
  });
});

describe("planMode", () => {
  it("exact when the work fits, simulation otherwise", () => {
    expect(EXACT_LIMIT).toBe(3_000_000);
    expect(planMode("nlh", 8, 3)).toBe("exact"); // 528 boards
    expect(planMode("nlh", 9, 0)).toBe("exact"); // C(34,5) = 278 256 boards × 9 hands = 2.5M ≤ limit
    expect(planMode("nlh", 2, 0)).toBe("sim"); // C(48,5) = 1 712 304 × 2 = 3.4M > limit: the limit counts hands too
    expect(planMode("plo4", 2, 0)).toBe("sim"); // C(44,5) · 2 · 60 ≫ limit
    expect(planMode("plo5", 9, 3)).toBe("exact"); // 45 + 3 = 48 cards used, C(4,2) = 6 boards × 9 × 100
  });
});
```

- [ ] **Step 2: Запустить — падает.**

- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/tools/equity.ts — equity of 2–9 hands: exact over every board completion when that is cheap
// (planMode), otherwise Monte-Carlo in batches (the worker loops equitySample and posts toResult after each batch).
// equity = wins + tie shares (a pot split k ways gives each 1/k).
import { evalWeight, type Game } from "./games";
import { handValue } from "./eval";
import type { Rng } from "./rng";

export const EXACT_LIMIT = 3_000_000;
export type Mode = "exact" | "sim";
export interface Tally { total: number; win: Float64Array; tie: Float64Array; share: Float64Array }
export interface EquityRow { win: number; tie: number; equity: number }
export interface EquityResult { mode: Mode; samples: number; rows: EquityRow[] }

export const newTally = (n: number): Tally => ({ total: 0, win: new Float64Array(n), tie: new Float64Array(n), share: new Float64Array(n) });

function choose(n: number, k: number): number {
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return Math.round(r);
}

/** Exact if boards × hands × 5-card evaluations per hand stays under EXACT_LIMIT. */
export function planMode(game: Game, handCount: number, boardCount: number): Mode {
  const used = handCount * ({ nlh: 2, plo4: 4, plo5: 5 } as const)[game] + boardCount;
  const boards = choose(52 - used, 5 - boardCount);
  return boards * handCount * evalWeight(game) <= EXACT_LIMIT ? "exact" : "sim";
}

const values = new Float64Array(9);
function score(game: Game, hands: number[][], board: ArrayLike<number>, t: Tally) {
  let best = -1, winners = 0;
  for (let i = 0; i < hands.length; i++) {
    const v = handValue(game, hands[i], board);
    values[i] = v;
    if (v > best) { best = v; winners = 1; } else if (v === best) winners++;
  }
  for (let i = 0; i < hands.length; i++)
    if (values[i] === best) {
      t.share[i] += 1 / winners;
      if (winners === 1) t.win[i]++;
      else t.tie[i]++;
    }
  t.total++;
}

function restOf(hands: number[][], board: number[]): number[] {
  const used = new Set([...hands.flat(), ...board]);
  return Array.from({ length: 52 }, (_, i) => i).filter((i) => !used.has(i));
}

export function equityExact(game: Game, hands: number[][], board: number[]): EquityResult {
  const t = newTally(hands.length);
  const rest = restOf(hands, board);
  const full = new Int32Array(5);
  board.forEach((c, i) => (full[i] = c));
  const need = 5 - board.length;
  const walk = (from: number, k: number) => {
    if (k === need) return score(game, hands, full, t);
    for (let i = from; i < rest.length; i++) {
      full[board.length + k] = rest[i];
      walk(i + 1, k + 1);
    }
  };
  walk(0, 0);
  return toResult(t, "exact");
}

/** Adds `count` random board completions to the tally. */
export function equitySample(game: Game, hands: number[][], board: number[], count: number, rnd: Rng, t: Tally): void {
  const rest = restOf(hands, board);
  const full = new Int32Array(5);
  board.forEach((c, i) => (full[i] = c));
  const need = 5 - board.length;
  for (let n = 0; n < count; n++) {
    for (let k = 0; k < need; k++) {
      const j = k + Math.floor(rnd() * (rest.length - k));
      [rest[k], rest[j]] = [rest[j], rest[k]];
      full[board.length + k] = rest[k];
    }
    score(game, hands, full, t);
  }
}

export function toResult(t: Tally, mode: Mode): EquityResult {
  const n = t.total || 1;
  return {
    mode,
    samples: t.total,
    rows: Array.from(t.share, (_, i) => ({ win: t.win[i] / n, tie: t.tie[i] / n, equity: t.share[i] / n })),
  };
}

/** Largest standard error of an equity in a simulation (0 for exact). */
export function maxStdErr(r: EquityResult): number {
  if (r.mode === "exact" || !r.samples) return 0;
  return Math.max(...r.rows.map((x) => Math.sqrt((x.equity * (1 - x.equity)) / r.samples)));
}
```

- [ ] **Step 4: Запустить — проходит.**
- [ ] **Step 5: Commit** — `git commit -m "web(tools): exact and Monte-Carlo equity"`.

### Task 4: ICM и чип-чоп

**Files:**
- Create: `web/src/lib/learn/tools/icm.ts`
- Test: `web/src/lib/learn/tools/icm.test.ts`

- [ ] **Step 1: Тест**

```ts
// web/src/lib/learn/tools/icm.test.ts
import { describe, expect, it } from "vitest";
import { chipChop, icm } from "./icm";

const close = (a: number[], b: number[], d = 2) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], d));

describe("icm", () => {
  it("3 players", () => close(icm([5000, 3000, 2000], [50, 30, 20]), [38.39, 32.75, 28.86]));
  it("bubble: 4 players, 3 paid places", () => close(icm([4000, 3000, 2000, 1000], [50, 30, 20]), [33.6, 29.49, 23.59, 13.32]));
  it("9-handed final table (the preset)", () =>
    close(
      icm([4850000, 3620000, 2975000, 2410000, 1890000, 1540000, 1180000, 905000, 630000], [182400, 118300, 84100, 61200, 45300, 34200, 26400, 20800, 16700]),
      [100773, 87987, 79950, 71890, 63388, 56919, 49466, 43086, 35940],
      0,
    ));
  it("2 players: second prize + (first − second) × chip share", () => close(icm([7000, 3000], [100, 60]), [60 + 40 * 0.7, 60 + 40 * 0.3], 9));
  it("payouts beyond the number of players are ignored", () => {
    const r = icm([5000, 3000, 2000], [50, 30, 20, 10, 5]);
    close(r, [38.39, 32.75, 28.86]);
    expect(r.reduce((a, b) => a + b)).toBeCloseTo(100, 9);
  });
});

describe("chipChop", () => {
  it("everyone gets the smallest prize, the rest goes by chips", () => close(chipChop([5000, 3000, 2000], [50, 30, 20]), [20 + 40 * 0.5, 20 + 40 * 0.3, 20 + 40 * 0.2], 9));
  it("on the bubble the smallest prize is $0", () => close(chipChop([4000, 3000, 2000, 1000], [50, 30, 20]), [40, 30, 20, 10], 9));
});
```

- [ ] **Step 2: Запустить — падает.**

- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/tools/icm.ts — Malmuth–Harville ICM for 2–9 stacks: P(1st) = chip share, then the same over the
// rest. Memo by the set of players still left (their count fixes the place), 2^9 states — instant.
// Payouts: places 1..N for N players; missing places pay 0 (bubble), extra places are ignored.

const prizes = (n: number, payouts: number[]) => Array.from({ length: n }, (_, k) => payouts[k] ?? 0);

export function icm(stacks: number[], payouts: number[]): number[] {
  const n = stacks.length;
  const pay = prizes(n, payouts);
  const memo = new Map<number, Float64Array>();
  const rec = (mask: number, place: number): Float64Array => {
    const hit = memo.get(mask);
    if (hit) return hit;
    const out = new Float64Array(n);
    let total = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) total += stacks[i];
    if (place < n && total > 0)
      for (let i = 0; i < n; i++) {
        if (!(mask & (1 << i))) continue;
        const p = stacks[i] / total;
        out[i] += p * pay[place];
        const sub = rec(mask & ~(1 << i), place + 1);
        for (let j = 0; j < n; j++) out[j] += p * sub[j];
      }
    memo.set(mask, out);
    return out;
  };
  return Array.from(rec((1 << n) - 1, 0));
}

/** Chip-chop deal: each gets the smallest prize among places 1..N, the rest of the pool by chip share. */
export function chipChop(stacks: number[], payouts: number[]): number[] {
  const n = stacks.length;
  const pay = prizes(n, payouts);
  const floor = Math.min(...pay);
  const rest = pay.reduce((a, b) => a + b, 0) - floor * n;
  const total = stacks.reduce((a, b) => a + b, 0);
  return stacks.map((s) => floor + (total ? (rest * s) / total : 0));
}
```

- [ ] **Step 4: Запустить — проходит.**
- [ ] **Step 5: Commit** — `git commit -m "web(tools): ICM and chip-chop"`.

### Task 5: Состояние экрана эквити

**Files:**
- Create: `web/src/lib/learn/tools/equity-state.ts`
- Test: `web/src/lib/learn/tools/equity-state.test.ts`

Ячейка — место (`seat` 0..8, `i` — номер карты) или борд (`seat: "board"`, `i` 0..4). Фокус — активная ячейка.

- [ ] **Step 1: Тест**

```ts
// web/src/lib/learn/tools/equity-state.test.ts
import { describe, expect, it } from "vitest";
import { calcInput, emptyState, reduce, usedCards, type EquityState } from "./equity-state";
import { mulberry32 } from "./rng";

const pick = (s: EquityState, ...codes: string[]) => codes.reduce((x, code) => reduce(x, { type: "pick", code }), s);

describe("equity state", () => {
  it("starts on seat 1 card 1; picking fills the seat, then the next seat", () => {
    let s = pick(emptyState("nlh"), "As", "Ks", "Qh");
    expect(s.seats[0]).toEqual(["As", "Ks"]);
    expect(s.seats[1]).toEqual(["Qh", null]);
    expect(s.focus).toEqual({ seat: 1, i: 1 });
    s = reduce(s, { type: "focus", slot: { seat: "board", i: 0 } });
    s = pick(s, "Kh", "Ts", "4s");
    expect(s.board).toEqual(["Kh", "Ts", "4s", null, null]);
    expect(s.focus).toEqual({ seat: "board", i: 3 });
  });
  it("a card already on the table cannot be picked again", () => {
    const s = pick(emptyState("nlh"), "As", "As");
    expect(s.seats[0]).toEqual(["As", null]);
  });
  it("after the last seat and the last board card focus is cleared", () => {
    let s = reduce(emptyState("nlh"), { type: "focus", slot: { seat: 8, i: 0 } });
    s = pick(s, "2c", "3c");
    expect(s.focus).toBeNull();
    s = reduce(s, { type: "focus", slot: { seat: "board", i: 4 } });
    s = pick(s, "4c");
    expect(s.focus).toBeNull();
  });
  it("remove frees the card and focuses its slot", () => {
    let s = pick(emptyState("nlh"), "As", "Ks");
    s = reduce(s, { type: "remove", slot: { seat: 0, i: 0 } });
    expect(s.seats[0]).toEqual([null, "Ks"]);
    expect(s.focus).toEqual({ seat: 0, i: 0 });
    expect(usedCards(s).has("As")).toBe(false);
  });
  it("switching game clears hands to the new size and keeps the board", () => {
    let s = reduce(pick(emptyState("nlh"), "As", "Ks"), { type: "focus", slot: { seat: "board", i: 0 } });
    s = pick(s, "2c", "3c", "4c");
    s = reduce(s, { type: "game", game: "plo5" });
    expect(s.seats[0]).toEqual([null, null, null, null, null]);
    expect(s.board.slice(0, 3)).toEqual(["2c", "3c", "4c"]);
  });
  it("random deals the seats that have a card, or the first two", () => {
    const a = reduce(emptyState("plo4"), { type: "random", rnd: mulberry32(1) });
    expect(a.seats.filter((x) => x.every(Boolean))).toHaveLength(2);
    let b = reduce(emptyState("nlh"), { type: "focus", slot: { seat: 4, i: 0 } });
    b = pick(b, "As");
    b = reduce(b, { type: "random", rnd: mulberry32(2) });
    expect(b.seats[4][0]).toBe("As");
    expect(b.seats[4][1]).not.toBeNull();
    expect(b.seats.filter((x) => x.some(Boolean))).toHaveLength(1);
    const all = [...b.seats.flat(), ...b.board].filter(Boolean);
    expect(new Set(all).size).toBe(all.length);
  });
  it("calcInput: complete hands, missing counts and hints", () => {
    let s = pick(emptyState("nlh"), "As", "Ks", "Qh");
    expect(calcInput(s)).toMatchObject({ hint: "need-hands", missing: { 1: 1 } });
    s = pick(s, "Qd");
    expect(calcInput(s)).toMatchObject({ hint: null, hands: [{ seat: 0 }, { seat: 1 }], board: [] });
    s = pick(reduce(s, { type: "focus", slot: { seat: "board", i: 0 } }), "2c");
    expect(calcInput(s).hint).toBe("need-flop");
  });
});
```

- [ ] **Step 2: Запустить — падает.**

- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/tools/equity-state.ts — the equity screen's state: 9 seats × HOLE[game] cards, 5 board cards
// and the focused slot. A pick fills the focused slot and moves focus to the next empty slot of the same seat, then
// the next seat (board: the next board slot); after the last one focus is null (nothing is active).
import { DECK } from "./deck";
import { HOLE, SEATS, type Game } from "./games";
import type { Rng } from "./rng";

export type Slot = { seat: number; i: number } | { seat: "board"; i: number };
export interface EquityState { game: Game; seats: (string | null)[][]; board: (string | null)[]; focus: Slot | null }
export type EquityAction =
  | { type: "focus"; slot: Slot }
  | { type: "pick"; code: string }
  | { type: "remove"; slot: Slot }
  | { type: "game"; game: Game }
  | { type: "clear" }
  | { type: "random"; rnd: Rng }
  | { type: "load"; state: EquityState };

const seatsFor = (game: Game) => Array.from({ length: SEATS }, () => Array<string | null>(HOLE[game]).fill(null));
export const emptyState = (game: Game = "nlh"): EquityState => ({ game, seats: seatsFor(game), board: Array(5).fill(null), focus: { seat: 0, i: 0 } });

export function usedCards(s: EquityState): Set<string> {
  return new Set([...s.seats.flat(), ...s.board].filter((c): c is string => !!c));
}
const get = (s: EquityState, at: Slot) => (at.seat === "board" ? s.board[at.i] : s.seats[at.seat][at.i]);
function set(s: EquityState, at: Slot, code: string | null): EquityState {
  if (at.seat === "board") return { ...s, board: s.board.map((c, k) => (k === at.i ? code : c)) };
  const seat = at.seat;
  return { ...s, seats: s.seats.map((row, n) => (n === seat ? row.map((c, k) => (k === at.i ? code : c)) : row)) };
}

/** Next empty slot after `at`: same seat, then the following seats; on the board — the following board slots. */
export function nextEmpty(s: EquityState, at: Slot): Slot | null {
  if (at.seat === "board") {
    for (let i = at.i + 1; i < 5; i++) if (!s.board[i]) return { seat: "board", i };
    return null;
  }
  for (let seat = at.seat; seat < SEATS; seat++)
    for (let i = seat === at.seat ? at.i + 1 : 0; i < s.seats[seat].length; i++) if (!s.seats[seat][i]) return { seat, i };
  return null;
}

export function reduce(s: EquityState, a: EquityAction): EquityState {
  switch (a.type) {
    case "focus":
      return { ...s, focus: a.slot };
    case "pick": {
      if (!s.focus || usedCards(s).has(a.code)) return s;
      const next = set(s, s.focus, a.code);
      return { ...next, focus: nextEmpty(next, s.focus) };
    }
    case "remove":
      return get(s, a.slot) ? { ...set(s, a.slot, null), focus: a.slot } : { ...s, focus: a.slot };
    case "game":
      return a.game === s.game ? s : { ...s, game: a.game, seats: seatsFor(a.game), focus: { seat: 0, i: 0 } };
    case "clear":
      return emptyState(s.game);
    case "random": {
      const used = usedCards(s);
      const deck = DECK.filter((c) => !used.has(c));
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(a.rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      const started = s.seats.map((row, n) => (row.some(Boolean) ? n : -1)).filter((n) => n >= 0);
      const targets = started.length ? started : [0, 1];
      const seats = s.seats.map((row, n) => (targets.includes(n) ? row.map((c) => c ?? deck.pop()!) : row));
      return { ...s, seats, focus: null };
    }
    case "load":
      return a.state;
  }
}

export interface CalcInput {
  hands: { seat: number; cards: string[] }[];
  board: string[];
  /** Seat index → how many cards it still needs (seats with some but not all cards). */
  missing: Record<number, number>;
  hint: "need-hands" | "need-flop" | null;
}

export function calcInput(s: EquityState): CalcInput {
  const hands: CalcInput["hands"] = [];
  const missing: Record<number, number> = {};
  s.seats.forEach((row, seat) => {
    const have = row.filter(Boolean).length;
    if (have === row.length) hands.push({ seat, cards: row as string[] });
    else if (have) missing[seat] = row.length - have;
  });
  const board = s.board.filter((c): c is string => !!c);
  const hint = hands.length < 2 ? "need-hands" : board.length === 1 || board.length === 2 ? "need-flop" : null;
  return { hands, board, missing, hint };
}
```

- [ ] **Step 4: Запустить — проходит.**
- [ ] **Step 5: Commit** — `git commit -m "web(tools): equity screen state"`.

### Task 6: Состояние экрана ICM

**Files:**
- Create: `web/src/lib/learn/tools/icm-state.ts`
- Test: `web/src/lib/learn/tools/icm-state.test.ts`

- [ ] **Step 1: Тест**

```ts
// web/src/lib/learn/tools/icm-state.test.ts
import { describe, expect, it } from "vitest";
import { PRESETS, icmView, parseAmount, splitPaste } from "./icm-state";

describe("amounts", () => {
  it("parses with spaces, NBSP, $ and thousands commas", () => {
    expect(parseAmount("182 400")).toBe(182400);
    expect(parseAmount("$182,400")).toBe(182400);
    expect(parseAmount("16 700")).toBe(16700);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });
  it("splits a pasted list", () => {
    expect(splitPaste("182 400\n118 300\n84 100")).toEqual([182400, 118300, 84100]);
    expect(splitPaste("$182,400 $118,300")).toEqual([182400, 118300]);
    expect(splitPaste("182400; 118300\t84100")).toEqual([182400, 118300, 84100]);
    expect(splitPaste("182400, 118300")).toEqual([182400, 118300]);
  });
});

describe("icmView", () => {
  it("final table preset: 9 players, pool, leader", () => {
    const v = icmView(PRESETS.final);
    if ("error" in v) throw new Error("expected rows");
    expect(v.rows).toHaveLength(9);
    expect(v.pool).toBe(589400);
    expect(Math.round(v.rows[0].icm)).toBe(100773);
    expect(Math.round(v.rows[0].diff)).toBe(-22409);
    expect(v.leader).toBe(0);
  });
  it("3 players on a 9-paid table use places 1–3, the rest are marked ignored", () => {
    const v = icmView({ ...PRESETS.final, players: PRESETS.final.players.slice(0, 3) });
    if ("error" in v) throw new Error("expected rows");
    expect(v.pool).toBe(182400 + 118300 + 84100);
    expect(v.ignored).toEqual([3, 4, 5, 6, 7, 8]);
  });
  it("empty and zero stacks are skipped; fewer than two players is an error", () => {
    const players = [{ name: "", stack: "1000" }, { name: "", stack: "" }, { name: "", stack: "0" }];
    expect(icmView({ players, payouts: ["100"] })).toEqual({ error: "need-players" });
  });
  it("flags payouts that grow down the list", () => {
    const v = icmView({ players: PRESETS.bubble.players, payouts: ["3000", "5000", "2000"] });
    if ("error" in v) throw new Error("expected rows");
    expect(v.rising).toEqual([1]);
  });
});
```

- [ ] **Step 2: Запустить — падает.**

- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/tools/icm-state.ts — the ICM screen: players (name, stack as typed) and payouts (as typed).
// icmView derives the table: players with a stack > 0 take part (2..9), they use payouts for places 1..N (missing
// → $0, the bubble), payouts past N are «ignored» (greyed in the UI), payouts that grow down the list are «rising».
import { chipChop, icm } from "./icm";

export interface IcmPlayer { name: string; stack: string }
export interface IcmState { players: IcmPlayer[]; payouts: string[] }
export const MAX_PLAYERS = 9;

const p = (stack: number): IcmPlayer => ({ name: "", stack: String(stack) });
export const PRESETS: Record<"final" | "bubble" | "blank", IcmState> = {
  final: {
    players: [4850000, 3620000, 2975000, 2410000, 1890000, 1540000, 1180000, 905000, 630000].map(p),
    payouts: ["182400", "118300", "84100", "61200", "45300", "34200", "26400", "20800", "16700"],
  },
  bubble: { players: [40000, 30000, 20000, 10000].map(p), payouts: ["5000", "3000", "2000"] },
  blank: { players: [{ name: "", stack: "" }, { name: "", stack: "" }], payouts: ["", "", ""] },
};

/** «182 400», «$182,400» → 182400; whole dollars, anything but digits is a separator. */
export function parseAmount(s: string): number | null {
  const digits = s.replace(/\D/g, "");
  return digits ? Number(digits) : null;
}

/** A pasted list of payouts: one per line, or separated by ; tab $ or «, » (comma + space). */
export function splitPaste(text: string): number[] {
  return text
    .split(/[\n;\t$]+|,\s+/)
    .map(parseAmount)
    .filter((n): n is number => n !== null && n > 0);
}

export interface IcmRowView { index: number; name: string; stack: number; share: number; icm: number; chop: number; diff: number }
export type IcmView =
  | { error: "need-players" }
  | { rows: IcmRowView[]; chips: number; pool: number; leader: number; ignored: number[]; rising: number[] };

export function icmView(s: IcmState): IcmView {
  const active = s.players
    .map((pl, index) => ({ index, name: pl.name, stack: parseAmount(pl.stack) ?? 0 }))
    .filter((x) => x.stack > 0);
  if (active.length < 2) return { error: "need-players" };
  const pays = s.payouts.map((x) => parseAmount(x) ?? 0);
  const n = active.length;
  const used = Array.from({ length: n }, (_, k) => pays[k] ?? 0);
  const stacks = active.map((x) => x.stack);
  const values = icm(stacks, used);
  const chop = chipChop(stacks, used);
  const chips = stacks.reduce((a, b) => a + b, 0);
  const leader = stacks.indexOf(Math.max(...stacks));
  return {
    rows: active.map((x, k) => ({ ...x, share: x.stack / chips, icm: values[k], chop: chop[k], diff: values[k] - chop[k] })),
    chips,
    pool: used.reduce((a, b) => a + b, 0),
    leader,
    ignored: pays.map((v, k) => (k >= n && v > 0 ? k : -1)).filter((k) => k >= 0),
    rising: pays.map((v, k) => (k > 0 && v > pays[k - 1] ? k : -1)).filter((k) => k >= 0),
  };
}
```

- [ ] **Step 4: Запустить — проходит.**
- [ ] **Step 5: Commit** — `git commit -m "web(tools): ICM screen state, presets and pasted payouts"`.

### Task 7: Ссылки на расчёт и связка с глоссарием

**Files:**
- Create: `web/src/lib/learn/tools/url.ts`, `web/src/lib/learn/tools/term-tools.ts`
- Test: `web/src/lib/learn/tools/url.test.ts`, `web/src/lib/learn/tools/term-tools.test.ts`

Формат: эквити — `g=nlh|plo4|plo5`, `h=AsKs,QhQd,,JcTc` (места по порядку, хвостовые пустые обрезаны), `b=KhTs4s`;
ICM — `s=` стеки через запятую, `p=` выплаты, `n=` имена (кодируются `URLSearchParams`).

- [ ] **Step 1: Тесты**

```ts
// web/src/lib/learn/tools/url.test.ts
import { describe, expect, it } from "vitest";
import { emptyState, reduce } from "./equity-state";
import { PRESETS } from "./icm-state";
import { equityFromQuery, equityToQuery, icmFromQuery, icmToQuery } from "./url";

describe("equity url", () => {
  it("round-trips seats, gaps and board", () => {
    let s = emptyState("plo4");
    for (const code of ["As", "Ad", "Kh", "Qh"]) s = reduce(s, { type: "pick", code });
    s = reduce(s, { type: "focus", slot: { seat: 2, i: 0 } });
    for (const code of ["Ks", "Kc"]) s = reduce(s, { type: "pick", code });
    s = reduce(s, { type: "focus", slot: { seat: "board", i: 0 } });
    for (const code of ["Kd", "9s", "5h"]) s = reduce(s, { type: "pick", code });
    const q = equityToQuery(s);
    expect(q).toBe("g=plo4&h=AsAdKhQh%2C%2CKsKc&b=Kd9s5h");
    const back = equityFromQuery(new URLSearchParams(q))!;
    expect(back.seats[0]).toEqual(["As", "Ad", "Kh", "Qh"]);
    expect(back.seats[1]).toEqual([null, null, null, null]);
    expect(back.seats[2]).toEqual(["Ks", "Kc", null, null]);
    expect(back.board).toEqual(["Kd", "9s", "5h", null, null]);
  });
  it("broken params give null (an empty table)", () => {
    expect(equityFromQuery(new URLSearchParams("g=nlh&h=AsAs"))).toBeNull(); // duplicate
    expect(equityFromQuery(new URLSearchParams("g=nlh&h=AsKsQs"))).toBeNull(); // too many cards for a seat
    expect(equityFromQuery(new URLSearchParams("g=nlh&h=AxKs"))).toBeNull(); // bad code
    expect(equityFromQuery(new URLSearchParams("g=razz&h=AsKs"))).toBeNull(); // unknown game
    expect(equityFromQuery(new URLSearchParams("g=nlh&b=2c3c4c5c6c7c"))).toBeNull(); // 6 board cards
    expect(equityFromQuery(new URLSearchParams(""))).toBeNull();
  });
});

describe("icm url", () => {
  it("round-trips stacks, payouts and names", () => {
    const s = { ...PRESETS.bubble, players: PRESETS.bubble.players.map((x, i) => ({ ...x, name: i === 0 ? "pokerfox" : "" })) };
    const back = icmFromQuery(new URLSearchParams(icmToQuery(s)))!;
    expect(back.players.map((x) => x.stack)).toEqual(["40000", "30000", "20000", "10000"]);
    expect(back.players[0].name).toBe("pokerfox");
    expect(back.payouts).toEqual(["5000", "3000", "2000"]);
  });
  it("broken params give null", () => {
    expect(icmFromQuery(new URLSearchParams("s=100&p=10"))).toBeNull(); // one player
    expect(icmFromQuery(new URLSearchParams("s=1,2,3,4,5,6,7,8,9,10&p=1"))).toBeNull(); // ten players
    expect(icmFromQuery(new URLSearchParams("s=100,abc&p=10"))).toBeNull();
  });
});
```

```ts
// web/src/lib/learn/tools/term-tools.test.ts
import { describe, expect, it } from "vitest";
import { GLOSSARY } from "@/content/learn/glossary";
import { TERM_TOOLS } from "./term-tools";

describe("TERM_TOOLS", () => {
  it("points only at existing glossary slugs", () => {
    const slugs = new Set(GLOSSARY.map((t) => t.slug));
    for (const slug of Object.keys(TERM_TOOLS)) expect(slugs.has(slug), slug).toBe(true);
  });
});
```

- [ ] **Step 2: Запустить — падает.**

- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/tools/url.ts — the calculators' state in the query string (shareable links, «посчитать в
// калькуляторе» links from the glossary). Anything invalid → null: the page opens its default state.
import { isCode } from "./deck";
import { emptyState, type EquityState } from "./equity-state";
import { HOLE, SEATS, isGame } from "./games";
import { MAX_PLAYERS, type IcmState } from "./icm-state";

const split2 = (s: string) => s.match(/.{1,2}/g) ?? [];

export function equityToQuery(s: EquityState): string {
  const seats = s.seats.map((row) => row.filter(Boolean).join(""));
  while (seats.length && !seats[seats.length - 1]) seats.pop();
  const q = new URLSearchParams({ g: s.game });
  if (seats.length) q.set("h", seats.join(","));
  const board = s.board.filter(Boolean).join("");
  if (board) q.set("b", board);
  return q.toString();
}

export function equityFromQuery(q: URLSearchParams): EquityState | null {
  const g = q.get("g");
  if (!isGame(g)) return null;
  const seatStr = (q.get("h") ?? "").split(",");
  const boardCards = split2(q.get("b") ?? "");
  if (seatStr.length > SEATS || boardCards.length > 5) return null;
  const s = emptyState(g);
  const seen = new Set<string>();
  const ok = (c: string) => isCode(c) && !seen.has(c) && !!seen.add(c);
  for (let n = 0; n < seatStr.length; n++) {
    const cards = split2(seatStr[n]);
    if (cards.length > HOLE[g] || !cards.every(ok)) return null;
    cards.forEach((c, i) => (s.seats[n][i] = c));
  }
  if (!boardCards.every(ok)) return null;
  boardCards.forEach((c, i) => (s.board[i] = c));
  return { ...s, focus: null };
}

export function icmToQuery(s: IcmState): string {
  const q = new URLSearchParams({ s: s.players.map((p) => p.stack).join(","), p: s.payouts.join(",") });
  if (s.players.some((p) => p.name)) q.set("n", s.players.map((p) => p.name).join(","));
  return q.toString();
}

export function icmFromQuery(q: URLSearchParams): IcmState | null {
  const stacks = (q.get("s") ?? "").split(",");
  const payouts = (q.get("p") ?? "").split(",");
  const names = (q.get("n") ?? "").split(",");
  const num = /^\d*$/;
  if (stacks.length < 2 || stacks.length > MAX_PLAYERS || payouts.length > MAX_PLAYERS) return null;
  if (![...stacks, ...payouts].every((x) => num.test(x))) return null;
  return { players: stacks.map((stack, i) => ({ stack, name: names[i] ?? "" })), payouts };
}
```

```ts
// web/src/lib/learn/tools/term-tools.ts — glossary terms that end with «Посчитать в калькуляторе», and the
// prefilled example each banner opens.
export type Tool = "equity" | "icm";
export const TOOL_PATH: Record<Tool, string> = { equity: "/learn/tools/equity", icm: "/learn/tools/icm" };
export const TERM_TOOLS: Record<string, Tool> = { equity: "equity", outs: "equity", "pot-odds": "equity", icm: "icm", bubble: "icm", chop: "icm" };
/** Banner links: AK of spades vs queens on K♥ 10♠ 4♠; the 4-handed bubble preset. */
export const TOOL_EXAMPLE: Record<Tool, string> = {
  equity: `${TOOL_PATH.equity}?g=nlh&h=AsKs%2CQhQd&b=KhTs4s`,
  icm: `${TOOL_PATH.icm}?s=40000%2C30000%2C20000%2C10000&p=5000%2C3000%2C2000`,
};
```

- [ ] **Step 4: Запустить — проходит.**
- [ ] **Step 5: Commit** — `git commit -m "web(tools): shareable query state, glossary term → tool map"`.

### Task 8: Воркер и хук `useEquity`

**Files:**
- Create: `web/src/lib/learn/tools/equity.worker.ts`, `web/src/lib/learn/tools/use-equity.ts`

Логика воркера — только склейка уже протестированных функций; проверяется в браузере (Task 14). CSP уже
разрешает `worker-src 'self'`: бандл воркера Next кладёт на свой origin.

- [ ] **Step 1: Воркер**

```ts
// web/src/lib/learn/tools/equity.worker.ts — runs one equity job at a time. Exact jobs post one result; simulations
// post after every batch until the largest standard error < 0.1 p.p. or 2 s pass. A newer job id cancels the
// current loop (checked between batches).
import { indexOf } from "./deck";
import { equityExact, equitySample, maxStdErr, newTally, planMode, toResult, type EquityResult } from "./equity";
import type { Game } from "./games";

export interface EquityJob { id: number; game: Game; hands: string[][]; board: string[] }
export interface EquityReply { id: number; result: EquityResult; done: boolean }

const BATCH = 20_000;
const TARGET_ERR = 0.001;
const BUDGET_MS = 2000;
let current = 0;

self.onmessage = (e: MessageEvent<EquityJob>) => {
  const { id, game } = e.data;
  current = id;
  const hands = e.data.hands.map((h) => h.map(indexOf));
  const board = e.data.board.map(indexOf);
  const post = (result: EquityResult, done: boolean) => (self as unknown as Worker).postMessage({ id, result, done } satisfies EquityReply);
  if (planMode(game, hands.length, board.length) === "exact") return post(equityExact(game, hands, board), true);
  const tally = newTally(hands.length);
  const start = performance.now();
  const step = () => {
    if (current !== id) return;
    equitySample(game, hands, board, BATCH, Math.random, tally);
    const r = toResult(tally, "sim");
    const done = maxStdErr(r) < TARGET_ERR || performance.now() - start > BUDGET_MS;
    post(r, done);
    if (!done) setTimeout(step, 0); // yield so a newer job's message can arrive
  };
  step();
};
```

- [ ] **Step 2: Хук**

```ts
// web/src/lib/learn/tools/use-equity.ts — one worker per page; every input change starts a new job (its id makes
// replies of older jobs ignored). null input (fewer than 2 complete hands, 1–2 board cards) clears the result.
"use client";
import { useEffect, useRef, useState } from "react";
import type { EquityResult } from "./equity";
import type { EquityJob, EquityReply } from "./equity.worker";
import type { Game } from "./games";

export function useEquity(input: { game: Game; hands: string[][]; board: string[] } | null) {
  const worker = useRef<Worker | null>(null);
  const job = useRef(0);
  const [state, setState] = useState<{ result: EquityResult | null; running: boolean }>({ result: null, running: false });
  const key = input ? JSON.stringify(input) : "";

  useEffect(() => {
    const w = new Worker(new URL("./equity.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<EquityReply>) => {
      if (e.data.id !== job.current) return;
      setState({ result: e.data.result, running: !e.data.done });
    };
    worker.current = w;
    return () => w.terminate();
  }, []);

  useEffect(() => {
    const id = ++job.current;
    if (!input || !worker.current) {
      setState({ result: null, running: false });
      return;
    }
    setState((s) => ({ ...s, running: true }));
    worker.current.postMessage({ id, ...input } satisfies EquityJob);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the input's identity
  }, [key]);

  return state;
}
```

Эффекты выполняются в порядке объявления, поэтому воркер создаётся раньше первой отправки. Проверить в браузере:
страница по ссылке с заполненным столом сразу показывает проценты (в dev со StrictMode эффекты запускаются дважды —
воркер пересоздаётся, задание уходит повторно, это нормально).

- [ ] **Step 3: Типы** — `cd web && npx tsc --noEmit` без ошибок.
- [ ] **Step 4: Commit** — `git commit -m "web(tools): equity worker and useEquity"`.

---

## Фаза 2. Интерфейс

Классы — Tailwind v4 проекта (`bg-surface`, `border-line`, `text-ink`, `text-muted-foreground`, `bg-brand`,
`text-brand-text`, `font-display`, `eyebrow`, `FOCUS_RING`). Размеры и отступы — по макетам Doop (там же видно
состояние каждого компонента).

### Task 9: Тексты RU/EN

**Files:** Modify `web/messages/ru.json`, `web/messages/en.json` — новый блок `learn.tools` (рядом с `learn.quiz`).

- [ ] **Step 1: RU**

```json
"tools": {
  "title": "Инструменты",
  "hub": {
    "title": "Инструменты",
    "lead": "Калькуляторы для разбора раздач и финальных столов — бесплатно и без регистрации.",
    "equity": { "name": "Калькулятор эквити", "text": "Шансы до 9 рук в холдеме и Омахе на любом этапе раздачи." },
    "icm": { "name": "ICM-калькулятор", "text": "Сколько денег стоит каждый стек на финальном столе." }
  },
  "banner": {
    "equity": { "title": "Посчитайте сами", "text": "Раздайте руки в калькуляторе эквити и посмотрите шансы на каждой улице.", "cta": "Открыть калькулятор" },
    "icm": { "title": "Посчитайте ICM", "text": "Введите стеки и выплаты — увидите, сколько стоит каждый стек в деньгах.", "cta": "Открыть ICM-калькулятор" }
  },
  "equity": {
    "title": "Калькулятор эквити",
    "seoTitle": "Калькулятор эквити для покера — холдем и Омаха, до 9 рук",
    "description": "Бесплатный калькулятор шансов в покере: до 9 рук в холдеме, Омахе 4 и Омахе 5, на префлопе, флопе, тёрне и ривере. Считается прямо в браузере.",
    "lead": "Раздайте карты до 9 игрокам и, если нужно, борд — увидите шансы каждой руки выиграть банк. Считается прямо в браузере.",
    "games": { "nlh": "Холдем", "plo4": "Омаха 4", "plo5": "Омаха 5" },
    "table": "Стол · 9 мест",
    "tableCards": "Стол · 9 мест · {n} карт",
    "board": "Борд",
    "boardHint": "Флоп · тёрн и ривер — любые",
    "odds": "Шансы",
    "seat": "Игрок {n}",
    "add": "Добавить руку",
    "addShort": "Рука",
    "addCards": "+ {n} карты",
    "needCards": "нужно ещё {n} карт.",
    "win": "Победа {p}",
    "tie": "Ничья {p}",
    "won": "Выиграл: {hand}",
    "exact": "Точно · {n} вариантов",
    "sim": "Симуляция · {n} тыс. раздач",
    "needHands": "Задайте карты хотя бы двум игрокам.",
    "needFlop": "На борде 1–2 карты: добавьте флоп целиком.",
    "omahaRule": "В Омахе играют ровно 2 карты с руки и 3 со стола — тройка или одна карта масти на руке ничего не дают.",
    "deck": "Колода",
    "pickFor": "Карта {i} из {n} для места {seat}",
    "pickBoard": "Карта борда {i}",
    "deckHint": "Серые — уже на столе",
    "suits": { "s": "Пики", "h": "Черви", "d": "Бубны", "c": "Трефы" },
    "done": "Готово",
    "random": "Случайные руки",
    "clear": "Очистить",
    "copy": "Скопировать ссылку",
    "copied": "Ссылка скопирована",
    "explain": "Эквити = победы + доля ничьих. Если вариантов слишком много, считаем симуляцией: погрешность меньше 0,1%.",
    "notes": [
      { "title": "Что такое эквити", "text": "Доля банка, которая «принадлежит» руке, если доиграть до конца без ставок. 60% — значит, в среднем рука забирает 60 из каждых 100 фишек банка.", "links": [["Эквити", "/learn/glossary/equity"], ["Ауты", "/learn/glossary/outs"]] },
      { "title": "Зачем сравнивать с банком", "text": "Если на колл нужно вложить меньшую долю банка, чем ваше эквити, колл выгоден на дистанции. Это и есть шансы банка.", "links": [["Шансы банка", "/learn/glossary/pot-odds"]] },
      { "title": "Финал турнира?", "text": "В турнире фишки ≠ деньги: перед олл-ином на финальном столе посмотрите, сколько стоит ваш стек в долларах.", "links": [["ICM-калькулятор", "/learn/tools/icm"]] }
    ],
    "faq": [
      { "q": "Как считается эквити?", "a": "Перебираем все варианты оставшихся карт борда, а если их слишком много — разыгрываем сотни тысяч случайных досдач. Эквити руки — доля выигранных досдач плюс её доля в ничьих." },
      { "q": "Чем Омаха отличается в расчёте?", "a": "В Омахе рука собирается ровно из двух карт с руки и трёх со стола. Калькулятор перебирает все такие сочетания, поэтому одна карта масти на руке не даёт флеш." },
      { "q": "Почему проценты в сумме дают 100?", "a": "Банк всегда кто-то забирает: при ничьей он делится между руками поровну, и каждая получает свою долю." }
    ]
  },
  "icm": {
    "title": "ICM-калькулятор",
    "seoTitle": "ICM-калькулятор для покерных турниров — 2–9 игроков",
    "description": "Сколько денег стоит каждый стек на финальном столе: модель ICM (Малмута–Харвилла) и сравнение с чип-чопом, от 2 до 9 игроков.",
    "lead": "Сколько денег стоит каждый стек на финальном столе. Введите стеки от 2 до 9 игроков и выплаты — расчёт по модели Малмута–Харвилла, прямо в браузере.",
    "presets": { "final": "Финалка 9 игроков", "bubble": "Бабл", "blank": "С нуля" },
    "payouts": "Выплаты",
    "place": "{n} место",
    "pool": "Призовой фонд",
    "pasteHint": "Можно вставить список выплат из новости или с сайта турнира — по одной сумме в строке.",
    "ignored": "не участвует: игроков меньше",
    "rising": "Выплата больше, чем за место выше",
    "stacks": "Стоимость стеков",
    "chips": "{n} фишек в игре",
    "addPlayer": "+ Игрок",
    "maxPlayers": "максимум 9",
    "remove": "Убрать игрока",
    "clear": "Очистить",
    "cols": { "player": "Игрок", "stack": "Стек", "share": "Фишки", "icm": "ICM", "diff": "vs чип-чоп" },
    "total": "Итого",
    "edit": "Изменить",
    "needPlayers": "Введите стеки хотя бы двух игроков.",
    "notes": [
      { "title": "Что такое ICM", "text": "Модель считает, с какой вероятностью каждый игрок займёт каждое место, исходя из доли фишек, и переводит это в деньги.", "links": [["ICM", "/learn/glossary/icm"]] },
      { "title": "Почему у лидера меньше", "text": "Первое место одно, а минимальную выплату получают все. Поэтому у чип-лидера доля денег меньше доли фишек, а короткие стеки по ICM стоят больше.", "links": [["Бабл", "/learn/glossary/bubble"]] },
      { "title": "Сделка на финале", "text": "Чип-чоп делит призовые пропорционально фишкам и выгоден лидерам. ICM-сделка честнее для коротких стеков — колонка справа показывает разницу.", "links": [["Чоп", "/learn/glossary/chop"], ["Калькулятор эквити", "/learn/tools/equity"]] }
    ],
    "faq": [
      { "q": "Можно посчитать троих, а не девятерых?", "a": "Да: от 2 до 9 игроков. Если выплат больше, чем игроков, в расчёт идут только места с первого по последнее занятое." },
      { "q": "Как посчитать бабл?", "a": "Введите больше игроков, чем призовых мест: места без выплаты получают $0." },
      { "q": "Что такое чип-чоп?", "a": "Каждый получает минимальную выплату, а остаток фонда делится пропорционально фишкам. Колонка «vs чип-чоп» показывает, сколько игрок выигрывает или теряет по ICM в сравнении с такой сделкой." }
    ]
  }
}
```

- [ ] **Step 2: EN** — тот же набор ключей в `en.json`, по-английски (English-first: термины equity, ICM, chip chop,
  bubble; «Player {n}»; пресеты «9-handed final», «Bubble», «Blank»). Плюральные формы RU — через ICU
  (`{n, plural, one {# карта} few {# карты} other {# карт}}`) в `needCards`, `addCards`, `tableCards`; проверить
  вывод для 4 и 5.
- [ ] **Step 3:** `cd web && npx vitest run` — тесты, сверяющие ключи ru/en (если есть), зелёные.
- [ ] **Step 4: Commit** — `git commit -m "web(tools): RU/EN texts"`.

### Task 10: Компоненты эквити

**Files:** Create `web/src/components/learn/tools/{equity-row,deck-picker,equity-table}.tsx`

- [ ] **Step 1: `equity-row.tsx`** — строка руки (Doop EquityRow): номер места (у фаворита — акцентный кружок),
  карты (`CardChip`; пустая ячейка — пунктирная кнопка 22×34, активная — акцентная рамка), подпись, эквити крупно
  справа, полоска на фоне строки `style={{ width: `${equity*100}%` }}`.

```tsx
// Doop EquityRow (cx819e2jjs): seat, cards, «Победа · Ничья», equity with a bar. lead = favourite; an empty seat is
// dashed («+ Добавить руку»). Slots are buttons: an empty one focuses, a filled one removes the card.
"use client";
import { useTranslations } from "next-intl";
import { CardChip } from "@/components/learn/card-chip";
import type { EquityRow as Row } from "@/lib/learn/tools/equity";
import type { Slot } from "@/lib/learn/tools/equity-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function EquityRow({
  seat, cards, row, lead, meta, focus, onSlot, compact,
}: {
  seat: number;
  cards: (string | null)[];
  row?: Row;
  lead?: boolean;
  /** Overrides the win/tie line: «нужно ещё N карт», «Выиграл: флеш». */
  meta?: string;
  focus: Slot | null;
  onSlot: (slot: Slot, filled: boolean) => void;
  compact?: boolean;
}) {
  const t = useTranslations("learn.tools.equity");
  const empty = cards.every((c) => !c);
  const line = meta ?? (row ? [t("win", { p: pct(row.win) }), t("tie", { p: pct(row.tie) })].join(" · ") : "");
  return (
    <div
      className={cn(
        "relative flex h-[60px] items-center gap-3 overflow-hidden rounded-xl border px-2.5 pr-4",
        empty ? "border-dashed border-line" : lead ? "border-brand/60 bg-surface" : "border-line bg-surface",
      )}
    >
      {row && !empty && (
        <span aria-hidden className={cn("absolute inset-y-0 left-0 border-r", lead ? "border-brand/55 bg-brand/20" : "border-ink/14 bg-ink/6")} style={{ width: pct(row.equity) }} />
      )}
      <span className={cn("relative grid size-6 flex-none place-items-center rounded-full text-[11.5px] font-bold", lead ? "bg-brand text-brand-foreground" : "bg-surface-2 text-muted-foreground")}>
        {seat + 1}
      </span>
      <span className="relative flex flex-none gap-[3px]">
        {cards.map((c, i) => {
          const active = focus?.seat === seat && focus.i === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSlot({ seat, i }, !!c)}
              aria-label={c ? t("clear") : t("add")}
              className={cn("rounded-[5px]", FOCUS_RING, !c && "h-[34px] w-[22px] border-[1.5px] border-dashed", !c && (active ? "border-brand" : "border-ink/28"))}
            >
              {c && <CardChip code={c} />}
            </button>
          );
        })}
      </span>
      <span className="relative flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("truncate text-sm font-semibold", empty && "font-medium text-muted-foreground")}>
          {empty ? `+ ${compact ? t("addShort") : t("add")}` : t("seat", { n: seat + 1 })}
        </span>
        {!empty && line && <span className="text-[11.5px] whitespace-nowrap text-muted-foreground tabular-nums">{line}</span>}
      </span>
      {row && !empty && <b className={cn("relative min-w-16 text-right font-display text-xl tabular-nums", lead && "text-brand-text")}>{pct(row.equity)}</b>}
    </div>
  );
}
```

- [ ] **Step 2: `deck-picker.tsx`** — `DeckGrid` (десктоп: 4 ряда × 13, ♠ ♥ ♦ ♣, A..2; состояния free/used/picked
  как Doop DeckCell) и `DeckSheet` (мобильный: `Sheet` из `@/components/ui/sheet`, снизу; вкладки мастей —
  `SegmentedTabs`; сетка 7 колонок из 13 достоинств выбранной масти; кнопка «Готово» закрывает).

```tsx
// Doop DeckCell (c33dmzh6oy): the card picker. DeckGrid — desktop 13×4; DeckSheet — mobile bottom sheet, suit tabs
// then ranks. used = already on the table (disabled), picked = the card in the focused slot.
"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { SUIT_GLYPH, parseCardCode } from "@/lib/learn/cards";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

const RANKS = "AKQJT98765432".split("");
const SUITS = ["s", "h", "d", "c"] as const;

function Cell({ code, used, picked, onPick }: { code: string; used: boolean; picked: boolean; onPick: (c: string) => void }) {
  const c = parseCardCode(code);
  const red = c.suit === "hearts" || c.suit === "diamonds";
  return (
    <button
      type="button"
      disabled={used}
      onClick={() => onPick(code)}
      aria-pressed={picked}
      className={cn(
        "flex h-[46px] w-full flex-col items-center justify-center gap-px rounded-[7px] font-display leading-none font-bold",
        FOCUS_RING,
        used ? "cursor-default border border-line bg-surface-2 text-muted-foreground/70" : "cursor-pointer bg-(--card-face)",
        !used && (red ? "text-(--card-red)" : "text-(--card-ink)"),
        picked && "-translate-y-0.5 ring-2 ring-brand",
      )}
    >
      <span className="text-[15px]">{c.rank}</span>
      <span className="text-[13px]">{SUIT_GLYPH[c.suit]}</span>
    </button>
  );
}

export function DeckGrid({ used, picked, onPick, className }: { used: Set<string>; picked?: string | null; onPick: (c: string) => void; className?: string }) {
  return (
    <div className={cn("grid grid-cols-13 gap-1.5", className)}>
      {SUITS.flatMap((s) => RANKS.map((r) => r + s)).map((code) => (
        <Cell key={code} code={code} used={used.has(code)} picked={picked === code} onPick={onPick} />
      ))}
    </div>
  );
}

export function DeckSheet({ open, title, used, picked, onPick, onClose }: {
  open: boolean; title: string; used: Set<string>; picked?: string | null; onPick: (c: string) => void; onClose: () => void;
}) {
  const t = useTranslations("learn.tools.equity");
  const [suit, setSuit] = useState<(typeof SUITS)[number]>("s");
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="rounded-t-[20px] px-4 pt-2.5 pb-6">
        <div className="flex items-center justify-between">
          <SheetTitle className="text-[15px] font-bold">{title}</SheetTitle>
          <button type="button" onClick={onClose} className={cn("text-13 text-muted-foreground", FOCUS_RING)}>{t("done")}</button>
        </div>
        <SegmentedTabs
          className="mt-3"
          value={suit}
          onChange={setSuit}
          items={SUITS.map((s) => ({ value: s, label: `${SUIT_GLYPH[parseCardCode(`A${s}`).suit]} ${t(`suits.${s}`)}` }))}
        />
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {RANKS.map((r) => r + suit).map((code) => (
            <Cell key={code} code={code} used={used.has(code)} picked={picked === code} onPick={onPick} />
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

`SheetContent` принимает `side="bottom"` (`web/src/components/ui/sheet.tsx`); `grid-cols-13` Tailwind v4 строит сам.

- [ ] **Step 3: `equity-table.tsx`** — стол на 9 мест (десктоп). Позиции мест в процентах от контейнера 600×540
  (из макета): `[[50,88.5],[23.3,82.4],[10.7,49.1],[18.3,18.1],[39.3,9.6],[60.7,9.6],[81.7,18.1],[89.3,49.1],[76.7,82.4]]`.
  Сукно — `rounded-full` с радиальным зелёным градиентом и коричневым кольцом (`shadow-[0_0_0_10px_#2A1D14,0_0_0_11px_#3A2A1E]`),
  как в Doop-кадре. В центре борд: 5 ячеек `PlayingCard size="sm"` или пунктир «+», подпись `boardHint`. У места —
  карты (холдем — рядом с зазором 3px; Омаха — веером, `-ml-[21px]` у всех, кроме первой) и пилюля «N · X%»
  (у фаворита — акцентная). Пустое место в холдеме — два пунктирных прямоугольника; в Омахе — одна плашка
  `addCards` шириной 96px. Клик по пустой ячейке — `onSlot(slot, false)`, по карте — `onSlot(slot, true)`.

```tsx
// Desktop 9-max table for the equity calculator (Doop «калькулятор эквити» desktop frames). PokerTable (6 seats,
// learn pages) is not reused. Omaha hands are fanned; an empty Omaha seat is one dashed «+ 4 карты» plate.
"use client";
import { useTranslations } from "next-intl";
import { PlayingCard } from "@/components/learn/playing-card";
import type { EquityResult } from "@/lib/learn/tools/equity";
import type { EquityState, Slot } from "@/lib/learn/tools/equity-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

const POS = [[50, 88.5], [23.3, 82.4], [10.7, 49.1], [18.3, 18.1], [39.3, 9.6], [60.7, 9.6], [81.7, 18.1], [89.3, 49.1], [76.7, 82.4]];
const GHOST = "grid h-[58px] w-[42px] place-items-center rounded-[7px] border-[1.5px] border-dashed text-muted-foreground";

export function EquityTable({ state, result, seatOfRow, lead, onSlot }: {
  state: EquityState;
  result: EquityResult | null;
  /** seat index → row index in result.rows (complete hands only). */
  seatOfRow: Map<number, number>;
  lead: number | null;
  onSlot: (slot: Slot, filled: boolean) => void;
}) {
  const t = useTranslations("learn.tools.equity");
  const omaha = state.game !== "nlh";
  const isFocus = (s: Slot) => state.focus?.seat === s.seat && state.focus.i === s.i;
  return (
    <div className="relative mx-auto aspect-[600/540] w-full max-w-[600px]">
      <div className="absolute top-[14.8%] left-[10.8%] h-[68.5%] w-[78.4%] rounded-full bg-[radial-gradient(ellipse_at_50%_40%,#1F5A3A,#123824_70%)] shadow-[0_0_0_10px_#2A1D14,0_0_0_11px_#3A2A1E,0_24px_60px_rgb(0_0_0/0.5)]" />
      <div className="absolute top-[49%] left-1/2 flex -translate-1/2 flex-col items-center gap-2">
        <div className="flex gap-[5px]">
          {state.board.map((c, i) => (
            <button key={i} type="button" onClick={() => onSlot({ seat: "board", i }, !!c)} className={cn("rounded-[7px]", FOCUS_RING)}>
              {c ? <PlayingCard code={c} size="sm" /> : <span className={cn(GHOST, isFocus({ seat: "board", i }) ? "border-brand text-brand-text" : "border-white/35")}>+</span>}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-semibold tracking-[0.14em] text-white/60 uppercase">{t("boardHint")}</span>
      </div>
      {state.seats.map((cards, seat) => {
        const row = seatOfRow.has(seat) ? result?.rows[seatOfRow.get(seat)!] : undefined;
        const empty = cards.every((c) => !c);
        return (
          <div key={seat} className="absolute flex -translate-1/2 flex-col items-center gap-1.5" style={{ left: `${POS[seat][0]}%`, top: `${POS[seat][1]}%` }}>
            {omaha && empty ? (
              <button type="button" onClick={() => onSlot({ seat, i: 0 }, false)} className={cn(GHOST, "w-24 bg-surface text-xs font-semibold", isFocus({ seat, i: 0 }) ? "border-brand text-brand-text" : "border-ink/30", FOCUS_RING)}>
                {t("addCards", { n: cards.length })}
              </button>
            ) : (
              <div className={cn("flex", !omaha && "gap-[3px]")}>
                {cards.map((c, i) => (
                  <button key={i} type="button" onClick={() => onSlot({ seat, i }, !!c)} className={cn("rounded-[7px]", omaha && i > 0 && "-ml-[21px]", FOCUS_RING)}>
                    {c ? <PlayingCard code={c} size="sm" /> : <span className={cn(GHOST, "bg-surface", isFocus({ seat, i }) ? "border-brand text-brand-text" : "border-ink/30")}>+</span>}
                  </button>
                ))}
              </div>
            )}
            <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap tabular-nums", lead === seat ? "border-brand bg-brand text-brand-foreground" : "border-line bg-surface-2", empty && "border-dashed")}>
              <i className="font-medium not-italic opacity-60">{seat + 1}</i>
              {empty ? t("add") : row ? `${(row.equity * 100).toFixed(1)}%` : "—"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 4:** `npx tsc --noEmit && npm run lint` — чисто.
- [ ] **Step 5: Commit** — `git commit -m "web(tools): equity row, deck picker, 9-max table"`.

### Task 11: Экран и страница эквити

**Files:**
- Create: `web/src/components/learn/tools/equity-view.tsx`
- Create: `web/src/app/[locale]/learn/tools/equity/page.tsx`

- [ ] **Step 1: `equity-view.tsx`** — клиентский экран.
  - Состояние: `useReducer(reduce, undefined, () => equityFromQuery(searchParams) ?? emptyState())`
    (`useSearchParams` из `next/navigation`).
  - Синхронизация URL: `useEffect` на `state` → `router.replace(`${pathname}?${equityToQuery(state)}`, { scroll: false })`
    (`useRouter`, `usePathname` из `@/i18n/navigation`).
  - Расчёт: `const input = calcInput(state)`; в `useEquity` уходит `input.hint ? null : { game, hands: input.hands.map(h => h.cards), board: input.board }`.
    `seatOfRow` — `new Map(input.hands.map((h, k) => [h.seat, k]))`; фаворит — место с наибольшим `equity`.
  - 5 карт на борде: подпись строки — `t("won", { hand })`, где `hand` — `learn.hand.<CATEGORY_KEYS[categoryOf(handValue(...))]>`
    (для победителя/делёжа; у остальных — их категория без «Выиграл»).
  - Строка с неполной рукой: `meta = t("needCards", { n: missing[seat] })`.
  - Подпись режима: `exact`/`sim` с числом `result.samples` (для `sim` — в тысячах).
  - Раскладка: заголовок и `SegmentedTabs` игр; на `md+` — сетка `[minmax(0,1fr)_520px]`: панель со столом
    (`EquityTable`) + кнопки «Случайные руки» (`dispatch({type:"random", rnd: Math.random})`) и «Очистить»;
    справа «Шансы», в Омахе — плашка `omahaRule`, список `EquityRow` (все занятые места + первое пустое),
    `explain`. Ниже на `md+` — панель «Колода» с `DeckGrid` и заголовком `pickFor`/`pickBoard` по фокусу.
  - Мобильный (`max-md`): стола нет; борд — ряд из 5 ячеек на зелёной плашке; список `EquityRow compact`
    (занятые + одно пустое); клик по ячейке → фокус + `DeckSheet` открыт; выбор карты → `pick`; если фокус стал
    `null` — шторка закрывается.
  - Кнопка «Скопировать ссылку»: `navigator.clipboard.writeText(location.href)`, тост не нужен — текст кнопки
    на 2 с меняется на `copied`.
  - Подсказки `needHands`/`needFlop` — над списком, приглушённым текстом.

- [ ] **Step 2: Страница** (серверная): метаданные `pageMetadata({ locale, path: "/learn/tools/equity", title: t("seoTitle"), description: t("description") })`;
  хлебные крошки «Обучение / Инструменты / Калькулятор эквити» + `learnBreadcrumb`; `h1` и `lead` рендерятся на
  сервере; `<Suspense><EquityView /></Suspense>` (из-за `useSearchParams`); три пояснения (`notes`, ссылки через
  `Link`); `Faq` из `t.raw("faq")`; JSON-LD:

```ts
{
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: t("title"),
  url: absoluteUrl("/learn/tools/equity", locale),
  applicationCategory: "GameApplication",
  operatingSystem: "Any",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  inLanguage: locale,
}
```

  Обёртка — `PAGE` из `@/lib/ui` (ширина 1280, поля как на остальных страницах), как в Doop-кадре.

- [ ] **Step 3:** `npx tsc --noEmit && npm run lint`; `npm run dev` и открыть `http://localhost:3000/ru/learn/tools/equity?g=nlh&h=AsKs%2CQhQd%2CJcTc%2C9d9s%2CAh5h%2C8s7s%2CKdQc%2C6c6d&b=KhTs4s`
  — проценты как в тестовой раздаче (60,8 / 1,6 / 12,9 / 7,8 / 7,4 / 3,4 / 1,6 / 4,5), подпись «Точно · 528 вариантов».
- [ ] **Step 4: Commit** — `git commit -m "web(tools): equity calculator page"`.

### Task 12: Экран и страница ICM

**Files:**
- Create: `web/src/components/learn/tools/icm-row.tsx`, `web/src/components/learn/tools/icm-view.tsx`
- Create: `web/src/app/[locale]/learn/tools/icm/page.tsx`

- [ ] **Step 1: `icm-row.tsx`** — `IcmRow` (десктоп, сетка `28px minmax(0,1fr) 150px 80px 120px 110px`: место,
  имя — инпут без рамки с плейсхолдером «Игрок N», стек — инпут `inputMode="numeric"`, доля, ICM крупно, разница
  со знаком; плюс — `text-brand-text`, минус — приглушённый красный `text-[#FF6B6B]/80`; лидер — акцентный кружок
  места; кнопка удаления по наведению) и `IcmRowCompact` (мобильный, Doop IcmRowCompact). Деньги —
  `new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 0 })`, разница —
  с `signDisplay: "always"`.
- [ ] **Step 2: `icm-view.tsx`** — состояние `useState<IcmState>(() => icmFromQuery(searchParams) ?? PRESETS.final)`,
  URL — как в эквити (`icmToQuery`). Пресеты — пилюли сверху. Левая панель «Выплаты»: 9 строк «N место» с инпутом;
  строки из `view.ignored` — серые с подписью `ignored`; строки из `view.rising` — с предупреждением `rising`;
  `onPaste` в любой строке: если `splitPaste(text).length > 1` — `preventDefault` и разложить суммы, начиная с этой
  строки (не больше 9). Итог «Призовой фонд» = `view.pool`, подсказка `pasteHint`. Правая панель: шапка таблицы,
  строки игроков (у пустых стеков — строка без чисел), «+ Игрок» (до 9, иначе подпись `maxPlayers`), «Итого».
  `view.error` → вместо чисел подсказка `needPlayers`. Мобильный: выплаты сеткой 3×3 (`Изменить` раскрывает те же
  инпуты), игроки — `IcmRowCompact`.
- [ ] **Step 3: Страница** — как в Task 11: метаданные (`learn.tools.icm`), крошки, `h1`/`lead`, `<Suspense><IcmView/></Suspense>`,
  `notes`, `Faq`, JSON-LD `WebApplication` с `url` `/learn/tools/icm`.
- [ ] **Step 4:** `npx tsc --noEmit && npm run lint`; в браузере `/ru/learn/tools/icm` — ICM у первого игрока
  $100 773, разница −$22 409; пресет «Бабл» — у четвёртого $1 332; удалить шесть игроков из «Финалки» — фонд
  $384 800, выплаты 4–9 серые.
- [ ] **Step 5: Commit** — `git commit -m "web(tools): ICM calculator page"`.

### Task 13: Хаб, глоссарий, сайтмап

**Files:**
- Create: `web/src/components/learn/tools/tool-banner.tsx`
- Modify: `web/src/app/[locale]/learn/page.tsx`, `web/src/components/learn/term-view.tsx:179`, `web/src/lib/sitemap.ts`, `web/src/lib/sitemap.test.ts`

- [ ] **Step 1: Тест сайтмапа** — в `describe("learnEntries")` файла `sitemap.test.ts`:

```ts
it("lists both tools in every locale", () => {
  const urls = learnEntries(["omaha"]).map((e) => e.url);
  for (const path of ["/learn/tools/equity", "/learn/tools/icm"]) expect(urls.filter((u) => u.endsWith(path))).toHaveLength(2);
});
```

  Запустить — падает.
- [ ] **Step 2: Сайтмап** — в `learnEntries` после квизов:

```ts
...TOOL_PATHS.flatMap((path) => localizedEntries(path, undefined, { ...lastmod(TOOLS_UPDATED), changeFrequency: "monthly", priority: 0.6 })),
```

  где `import { TOOL_PATH } from "@/lib/learn/tools/term-tools"`, `const TOOL_PATHS = Object.values(TOOL_PATH)`,
  `export const TOOLS_UPDATED = "<дата релиза>"`; в `learnLastModified` добавить `TOOLS_UPDATED` в список дат.
  Запустить `npx vitest run src/lib/sitemap.test.ts` — проходит (если старые тесты считают общее число записей —
  обновить их числа на +4).
- [ ] **Step 3: `tool-banner.tsx`** — баннер в стиле `QuizBanner` (тот же градиент `border-brand/40`), текст
  `learn.tools.banner.<tool>`, ссылка `TOOL_EXAMPLE[tool]`:

```tsx
// «Посчитайте сами» under glossary terms from TERM_TOOLS (equity, outs, pot-odds → equity; icm, bubble, chop → ICM).
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { TOOL_EXAMPLE, type Tool } from "@/lib/learn/tools/term-tools";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function ToolBanner({ tool, className }: { tool: Tool; className?: string }) {
  const t = useTranslations(`learn.tools.banner.${tool}`);
  return (
    <div className={cn("flex flex-col gap-3.5 rounded-lg border border-brand/40 p-[18px] md:flex-row md:items-center md:gap-6 md:p-6", "bg-[linear-gradient(100deg,color-mix(in_srgb,var(--accent-brand)_22%,var(--surface)),var(--surface)_70%)]", className)}>
      <div className="flex-1">
        <h2 className="text-xl md:text-[22px]">{t("title")}</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">{t("text")}</p>
      </div>
      <Link href={TOOL_EXAMPLE[tool]} className={cn("inline-flex h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground", FOCUS_RING)}>
        {t("cta")}
      </Link>
    </div>
  );
}
```

- [ ] **Step 4: Глоссарий** — в `term-view.tsx` рядом с `QuizBanner` (строка ~179):

```tsx
{TERM_TOOLS[term.slug] && <ToolBanner tool={TERM_TOOLS[term.slug]} className={SECTION} />}
```

- [ ] **Step 5: Хаб** — в `web/src/app/[locale]/learn/page.tsx` перед секцией «Комбинации + словарь» новая
  `<section className={SECTION}>`: `h2` `learn.tools.hub.title`, подзаголовок `lead`, сетка `md:grid-cols-2` из двух
  карточек-ссылок (`PANEL`, название `font-display`, текст, стрелка) на `/learn/tools/equity` и `/learn/tools/icm`.
  Если хаб отдаёт `learnItemList` в JSON-LD — добавить оба инструмента в список.
- [ ] **Step 6:** `npx vitest run && npx tsc --noEmit && npm run lint` — зелёное.
- [ ] **Step 7: Commit** — `git commit -m "web(tools): learn hub section, glossary banners, sitemap"`.

---

## Фаза 3. Проверка

### Task 14: Проверка в браузере

- [ ] `npm run dev`; в Chrome (claude-in-chrome) на ширине 1280 и 390, обе локали:
  - эквити: ввод карт с пустого стола до 9 рук; повтор карты невозможен; снятие карты; переключение Холдем → Омаха 4
    → Омаха 5 (руки очищаются, борд остаётся); PLO5 на 9 руках без борда — подпись «Симуляция», проценты
    обновляются и останавливаются ≤ 2 с, интерфейс не замирает; 1–2 карты борда → подсказка; 5 карт →
    «Выиграл: …»; «Случайные руки»; «Скопировать ссылку» и открытие ссылки в новой вкладке;
  - тестовая раздача из Task 11 и Омаха из макета (`?g=plo4&h=AsAdKhQh%2CJcTc9d8d%2CKsKc7h6h%2CQsJsTd9h%2CAh5c4c3d%2C8s8c2h2d&b=Kd9s5h`)
    → 8,7 / 12,2 / 44,7 / 28,2 / 6,0 / 0,3;
  - ICM: проверки из Task 12, вставка «182 400\n118 300\n84 100» в строку 1 раскладывается на три места, имена
    сохраняются в ссылке;
  - глоссарий `/ru/learn/glossary/equity` и `/icm` — баннер ведёт на заполненный пример; хаб `/learn` — секция
    «Инструменты»; в консоли нет ошибок (CSP для воркера в том числе — проверить на `npm run build && npm start`,
    там CSP без `unsafe-eval`).
- [ ] Сверить экраны с Doop-кадрами (`get_frame_screenshot` пяти кадров) и поправить расхождения в отступах.
- [ ] Финальная проверка: `cd web && npx vitest run && npx tsc --noEmit && npm run lint && npm run build`.
- [ ] Commit поправок; PR из `feat/poker-tools` — по запросу владельца.
