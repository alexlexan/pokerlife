# «Обучение» (Learn) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the «Обучение» section designed in Doop (canvas `xokAQoqFkI`, page `fBv7z_R4-A`): hub, 20 game-rules pages, hand rankings, «Кто выиграл?» quiz with +10 points for the first 10/10, a 255-term glossary with a page per term, a «Обучение» nav item and a mobile ☰ menu, in RU and EN.

**Architecture:** Pages are static server components rendered from typed content modules (`web/src/content/learn/**`), one module per page per locale, with an identical block structure in both locales (only text differs; cards, numbers and section ids must match — a test checks it). A small block renderer maps content blocks to React components ported from the Doop components (`PlayingCard`, `CardChip`, `PokerTable`/`TableSeat`, `HandRankRow`, `GameTile`, `QuizOption`, `QuizProgress`). The quiz deals and the hand evaluator live in the API (source of truth); `GET /learn/quiz` serves 10 random deals with answers, `POST /me/quiz` re-checks a 10/10 and grants +10 once through the existing points ledger (`PointsReason.QUIZ`, key `quiz:<userId>`).

**Tech Stack:** Next.js 16 App Router (read `web/node_modules/next/dist/docs/` before writing routing code — `web/AGENTS.md`), next-intl 4, Tailwind v4 (`bg-linear-to-b`, not `bg-gradient-*`), base-ui shadcn v4 (`render=` instead of `asChild`), TanStack Query 5, Express 5 + Prisma 7 + zod contracts, vitest.

**Work location:** worktree `/private/tmp/claude-501/-Users-aleks-Documents-PokerLife/3f5c0804-dc32-4803-b257-6d0b55ea5bc9/scratchpad/wt-learn`, branch `feat/learn` (from `origin/main`). Never commit on `main`; the owner merges. No `gh`: give the compare link `https://github.com/alexlexan/PokerLife/compare/main...feat/learn`.

---

## Decisions (fixed for this plan)

- **URLs** (same slug in both locales, prefix by next-intl): `/learn`, `/learn/hand-rankings`, `/learn/quiz`, `/learn/glossary`, `/learn/glossary/[term]`, `/learn/[game]` for the 20 games:
  `texas-holdem, omaha, omaha-hi-lo, short-deck, seven-card-stud, five-card-stud, razz, 2-7-triple-draw, badugi, ofc, horse, 8-game, stud-hi-lo, big-o, 2-7-single-draw, 2-7-ofc, taiwanese, bomb-pots, big-bet-mix, dealers-choice`.
- **Desktop Doop frame is the content master.** The site is one responsive page; mobile frames only show how it collapses (TOC → dropdown, tables → cards, FAQ → accordion, PokerTable `compact` below `md`).
- **Content language:** RU text is taken from the frames; EN is a translation done in this plan (own words, standard English poker terms as on pokernews.com). Game h1: RU page — Russian title with English subtitle (English h1 for 2-7, HORSE, 8-Game, OFC, Big O, Big Bet Mix, Dealer's Choice); EN page — English.
- **Glossary:** headword English large, Russian small; categories exactly «Действия, Стол и позиции, Руки и карты, Игры, Турниры, Сленг» (no «Стратегия»); sort letter by letter ignoring spaces, hyphens and slashes; search matches both spellings and synonyms.
- **Quiz:** 10 deals from a pool of ≥ 30, 15 s per deal (timeout = wrong), 3 players + «Банк делится поровну»; +10 points once per user, for the first 10/10; guests can play, sign-in prompt for the bonus.
- **Mobile nav:** bottom tab bar keeps 4 tabs (Главная, Игроки, Стримы, События); «Прогнозы», «Обучение», «Партнёрам», «Сообщить о проблеме», RU/EN, theme, profile + check-in move to a ☰ drawer in the mobile header (frame `Yt1uKMrYvA`).
- **Not in scope (YAGNI):** the «Скачать PDF» button on hand rankings (drop it), the «Предложить термин» form (drop it), «Термин дня» rotation (deterministic by date, no backend).

## Frame map (Doop, canvas `xokAQoqFkI`)

| Page | Desktop | Mobile |
|---|---|---|
| Hub `/learn` | XrvYXOgsJD | oDK8crUyIy |
| `texas-holdem` | hbV_WtO62y | loOF3pJNHP |
| `hand-rankings` | gjdEIEa7nM | pPOi4RV_Fl |
| Quiz question / answer / result | IJ4p7Z0fBH / H4DP2isPDv / SVhVggQ6cc | T8uv4OHsae / _eeZgZTPCu / sDcF4XDeO3 |
| `omaha` | 8wT6AMR33n | JAkYPYaUkL |
| `omaha-hi-lo` | 4r8oMePnzc | EwwnII2zHI |
| `short-deck` | pApS3wdofU | m_D_pyZ90d |
| `seven-card-stud` | nOPFWiHSub | vYYadgJiOF |
| `razz` | LrKCcNftsi | JqbzF8_XBQ |
| `2-7-triple-draw` | GCgS9oxwS_ | iLGaAnCcX9 |
| `badugi` | zs-SmbLNBI | S-q5LYiwjG |
| `ofc` | t3N-9h0QFj | nLJWjcZax5 |
| `five-card-stud` | OohYMC0_Fb | ixZJjse-Fx |
| `horse` | b-Sh7VYTwH | oY48CORskH |
| `8-game` | VYSLGMXU6u | JNsQHu0VxH |
| `stud-hi-lo` | A2QLrER95E | Hdogkeni7p |
| `big-o` | PlogsUksLK | kVS_C_3SnR |
| `2-7-single-draw` | cqQbafyLOJ | U3Ji8NK9dG |
| `2-7-ofc` | CamuazCi_V | 98I6RQywYA |
| `taiwanese` | ZJEf21pSQo | Y-_fFkydKh |
| `bomb-pots` | a5Uzvi31X3 | SzqPLWMJHj |
| `big-bet-mix` | w5uYBeQAf1 | UI0QWo-vZS |
| `dealers-choice` | skwmu0gIZY | BpwDcwNAby |
| Glossary | OPK4V8rqib | BTQ6XumcAm |
| Term page (Gutshot) | kTcuI6mcBJ | jrCt5rxsRT |
| Mobile ☰ menu (open) | — | Yt1uKMrYvA |

Doop components with planned code paths (read each with `get_component`, agent_name "Claude", before porting): PlayingCard `czu306yxvv` → `web/src/components/learn/playing-card.tsx`; CardChip `ckbo17tc3a` → `card-chip.tsx`; PokerTable `cvy2bkeovu` + TableSeat `ckxn88026e` → `poker-table.tsx`; HandRankRow `csm8dgurtk` → `hand-rank-row.tsx`; GameTile `cnlqek78s4` → `game-tile.tsx`; QuizOption `cu10v9ono4` → `quiz-option.tsx`; QuizProgress `c1apm2ouil` → `quiz.tsx`; MobileHeader `c6qrjv5ku4`, NavBar `c46l3zlh2q`, TabBar `cdqgul1td3` → existing `header.tsx` / `mobile-tab-bar.tsx`.

## File structure

```
api/
  prisma/schema.prisma                          + PointsReason.QUIZ
  prisma/migrations/20261211120000_points_quiz/migration.sql
  src/lib/learn/hands.ts (+ .test.ts)           7-card hold'em evaluator
  src/lib/learn/quiz-deals.ts                   pool of deals (data only)
  src/lib/learn/quiz.ts (+ .test.ts)            pick 10, answers, verify a submission
  src/routes/learn.ts                           GET /learn/quiz
  src/routes/me.ts                              + POST /me/quiz
  src/contracts/learn.ts                        zod: quiz deal, quiz result
  src/app.ts                                    mount /learn
web/
  src/content/learn/types.ts                    content model (blocks, pages, glossary)
  src/content/learn/registry.ts                 slugs, game list, loaders per locale
  src/content/learn/{ru,en}/<slug>.ts           one LearnPage per game + hand-rankings
  src/content/learn/{ru,en}/hub.ts              hub texts
  src/content/learn/glossary.ts                 255 terms (both locales in one record)
  src/content/learn/content.test.ts             structure + card checks (ru vs en parity)
  src/lib/learn/cards.ts (+ .test.ts)           card token parsing ("Ah", "{Ah}" in text)
  src/lib/learn/glossary-sort.ts (+ .test.ts)   sort key + search
  src/components/learn/playing-card.tsx, card-chip.tsx, poker-table.tsx, hand-rank-row.tsx,
    game-tile.tsx, quiz-option.tsx, quiz.tsx, rich-text.tsx, blocks.tsx, page-toc.tsx,
    faq.tsx, learn-page-view.tsx, glossary-view.tsx, term-view.tsx
  src/app/[locale]/learn/page.tsx                hub
  src/app/[locale]/learn/[game]/page.tsx         game pages (generateStaticParams)
  src/app/[locale]/learn/hand-rankings/page.tsx
  src/app/[locale]/learn/quiz/page.tsx + quiz-view.tsx
  src/app/[locale]/learn/glossary/page.tsx
  src/app/[locale]/learn/glossary/[term]/page.tsx
  src/hooks/use-quiz.ts                          GET deals, POST result
  src/components/header.tsx                      + learn nav item, + ☰ button (md:hidden)
  src/components/mobile-menu.tsx                 the drawer
  src/components/mobile-tab-bar.tsx              4 tabs
  src/lib/sitemap.ts                             + learn URLs
  messages/{ru,en}.json                          "nav.learn", "learn.*" chrome strings
```

---

## Phase A — API: evaluator, quiz, points

### Task 1: Hold'em hand evaluator

**Files:** Create `api/src/lib/learn/hands.ts`, Test `api/src/lib/learn/hands.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// api/src/lib/learn/hands.test.ts
import { describe, it, expect } from "vitest";
import { parseCard, bestHand, compareHands } from "./hands";

const c = (s: string) => s.split(" ").map(parseCard);

describe("parseCard", () => {
  it("parses rank and suit", () => {
    expect(parseCard("Ah")).toEqual({ rank: 14, suit: "h" });
    expect(parseCard("Tc")).toEqual({ rank: 10, suit: "c" });
    expect(parseCard("2s")).toEqual({ rank: 2, suit: "s" });
  });
  it("rejects bad input", () => {
    expect(() => parseCard("1h")).toThrow();
    expect(() => parseCard("Ax")).toThrow();
  });
});

describe("bestHand", () => {
  it.each([
    ["Ah Kh Qh Jh Th 2c 3d", "straight_flush"],
    ["9s 9h 9d 9c 2h 3c 4d", "quads"],
    ["9s 9h 9d 2c 2h 3c 4d", "full_house"],
    ["Ah 9h 7h 4h 2h Kc Qd", "flush"],
    ["5c 4d 3h 2s Ah Kc Kd", "straight"],
    ["9s 9h 9d Ac Kh 3c 4d", "trips"],
    ["9s 9h 4d 4c Ah 3c 2d", "two_pair"],
    ["9s 9h 4d 5c Ah 3c Jd", "pair"],
    ["9s 8h 4d 5c Ah 3c Jd", "high_card"],
  ])("%s → %s", (cards, cat) => {
    expect(bestHand(c(cards)).category).toBe(cat);
  });
  it("wheel is a five-high straight", () => {
    expect(bestHand(c("5c 4d 3h 2s Ah 9c 9d")).ranks).toEqual([5, 4, 3, 2, 1]);
  });
  it("returns the five cards used", () => {
    expect(bestHand(c("Ah Kh Qh Jh Th 2c 3d")).cards.map((x) => x.rank).sort((a, b) => b - a)).toEqual([14, 13, 12, 11, 10]);
  });
});

describe("compareHands", () => {
  it("kicker decides", () => {
    const board = "Ks 9h 7d 4c 2s";
    const a = bestHand(c(`Kh Qc ${board}`));
    const b = bestHand(c(`Kd Jd ${board}`));
    expect(compareHands(a, b)).toBeGreaterThan(0);
  });
  it("board plays → tie", () => {
    const board = "As Ks Qs Js Ts";
    expect(compareHands(bestHand(c(`2h 3h ${board}`)), bestHand(c(`4d 5d ${board}`)))).toBe(0);
  });
  it("set beats top pair", () => {
    const board = "Ks 9h 7d 4c 2s";
    expect(compareHands(bestHand(c(`9c 9d ${board}`)), bestHand(c(`Kh Qc ${board}`)))).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run** `cd api && npx vitest run src/lib/learn/hands.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement**

```ts
// api/src/lib/learn/hands.ts — hold'em hand evaluator for the learn quiz: best 5 of 7, comparison.
export type Suit = "s" | "h" | "d" | "c";
export interface Card { rank: number; suit: Suit } // rank 2..14 (A = 14)
export type Category =
  | "high_card" | "pair" | "two_pair" | "trips" | "straight" | "flush" | "full_house" | "quads" | "straight_flush";
const ORDER: Category[] = ["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush"];

export interface Hand {
  category: Category;
  /** Tie-break ranks, most significant first (a wheel is [5,4,3,2,1]). */
  ranks: number[];
  /** The five cards that make the hand. */
  cards: Card[];
}

const RANKS = "23456789TJQKA";
export function parseCard(s: string): Card {
  const r = RANKS.indexOf(s[0]);
  const suit = s[1] as Suit;
  if (s.length !== 2 || r < 0 || !"shdc".includes(suit)) throw new Error(`bad card ${s}`);
  return { rank: r + 2, suit };
}
export const cardKey = (c: Card) => `${RANKS[c.rank - 2]}${c.suit}`;

function straightHigh(ranksDesc: number[]): number | null {
  const u = [...new Set(ranksDesc)];
  if (u.length !== 5) return null;
  if (u[0] - u[4] === 4) return u[0];
  if (u.join() === "14,5,4,3,2") return 5;
  return null;
}

function rank5(cards: Card[]): Hand {
  const rs = cards.map((c) => c.rank).sort((a, b) => b - a);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  const sh = straightHigh(rs);
  const counts = new Map<number, number>();
  for (const r of rs) counts.set(r, (counts.get(r) ?? 0) + 1);
  // groups sorted by size then rank
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const byGroups = groups.map(([r]) => r);
  const seq = (h: number) => [h, h - 1, h - 2, h - 3, h - 4].map((x) => (x === 1 ? 1 : x));
  if (flush && sh) return { category: "straight_flush", ranks: sh === 5 ? [5, 4, 3, 2, 1] : seq(sh), cards };
  if (groups[0][1] === 4) return { category: "quads", ranks: byGroups, cards };
  if (groups[0][1] === 3 && groups[1][1] === 2) return { category: "full_house", ranks: byGroups, cards };
  if (flush) return { category: "flush", ranks: rs, cards };
  if (sh) return { category: "straight", ranks: sh === 5 ? [5, 4, 3, 2, 1] : seq(sh), cards };
  if (groups[0][1] === 3) return { category: "trips", ranks: byGroups, cards };
  if (groups[0][1] === 2 && groups[1][1] === 2) return { category: "two_pair", ranks: byGroups, cards };
  if (groups[0][1] === 2) return { category: "pair", ranks: byGroups, cards };
  return { category: "high_card", ranks: rs, cards };
}

export function compareHands(a: Hand, b: Hand): number {
  const d = ORDER.indexOf(a.category) - ORDER.indexOf(b.category);
  if (d) return d;
  for (let i = 0; i < Math.max(a.ranks.length, b.ranks.length); i++) {
    const x = (a.ranks[i] ?? 0) - (b.ranks[i] ?? 0);
    if (x) return x;
  }
  return 0;
}

/** Best five of 5–7 cards. */
export function bestHand(cards: Card[]): Hand {
  if (cards.length < 5 || cards.length > 7) throw new Error("bestHand needs 5–7 cards");
  let best: Hand | null = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const h = rank5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
      if (!best || compareHands(h, best) > 0) best = h;
    }
  return best!;
}
```

- [ ] **Step 4: Run** the test — Expected: PASS.
- [ ] **Step 5: Commit** `git add api/src/lib/learn && git commit -m "feat(api): hold'em hand evaluator for the learn quiz"`

### Task 2: Quiz pool and verification

**Files:** Create `api/src/lib/learn/quiz-deals.ts`, `api/src/lib/learn/quiz.ts`, Test `api/src/lib/learn/quiz.test.ts`

- [ ] **Step 1: Write the pool** — `quiz-deals.ts` exports `QUIZ_DEALS: QuizDealSource[]` with **at least 30** deals:

```ts
// api/src/lib/learn/quiz-deals.ts — «Кто выиграл?» pool. Cards: rank 2-9 T J Q K A + suit s h d c.
// Each deal: 5 board cards, 3 players (seat 1..6 on the PokerTable, marker D/SB/BB or none), no card twice.
export interface QuizDealSource {
  id: string; // stable, e.g. "d01"
  board: [string, string, string, string, string];
  players: [QuizPlayerSource, QuizPlayerSource, QuizPlayerSource];
}
export interface QuizPlayerSource { name: { ru: string; en: string }; seat: 1 | 2 | 3 | 4 | 5 | 6; marker?: "D" | "SB" | "BB"; cards: [string, string] }

const P = (ru: string, en: string) => ({ ru, en });
export const ANNA = P("Анна", "Anna"), BORIS = P("Борис", "Boris"), VIKA = P("Вика", "Vika");

export const QUIZ_DEALS: QuizDealSource[] = [
  // d01 is the designed deal (frames IJ4p7Z0fBH / H4DP2isPDv): set of nines wins
  { id: "d01", board: ["Ks", "9h", "7d", "4c", "2s"], players: [
    { name: ANNA, seat: 1, marker: "SB", cards: ["Kh", "Qc"] },
    { name: BORIS, seat: 3, marker: "BB", cards: ["Kd", "Jd"] },
    { name: VIKA, seat: 5, marker: "D", cards: ["9c", "9d"] },
  ] },
  // … d02–d30+
];
```

Variety required across the pool (write the remaining deals by hand, names rotate between ANNA/BORIS/VIKA): ≥ 4 kicker decisions, ≥ 4 splits («Банк делится поровну»: board plays or same five cards), ≥ 3 flush vs straight, ≥ 3 two pair vs two pair (third pair / counterfeit), ≥ 2 full house vs full house, ≥ 2 wheel or broadway straights, ≥ 2 «pair on board» traps, the rest mixed. The test in Step 2 enforces validity and the minimum split count.

- [ ] **Step 2: Write the failing test**

```ts
// api/src/lib/learn/quiz.test.ts
import { describe, it, expect } from "vitest";
import { QUIZ_DEALS } from "./quiz-deals";
import { answerOf, pickQuiz, verifyQuiz, QUIZ_SIZE } from "./quiz";

describe("quiz pool", () => {
  it("has ≥ 30 deals with unique ids", () => {
    expect(QUIZ_DEALS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(QUIZ_DEALS.map((d) => d.id)).size).toBe(QUIZ_DEALS.length);
  });
  it.each(QUIZ_DEALS.map((d) => [d.id, d] as const))("%s: valid cards, no duplicates, distinct seats", (_id, d) => {
    const all = [...d.board, ...d.players.flatMap((p) => p.cards)];
    expect(all.every((c) => /^[2-9TJQKA][shdc]$/.test(c))).toBe(true);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(d.players.map((p) => p.seat)).size).toBe(3);
  });
  it("contains splits", () => {
    expect(QUIZ_DEALS.filter((d) => answerOf(d) === "split").length).toBeGreaterThanOrEqual(4);
  });
  it("designed deal: Vika's set wins", () => {
    expect(answerOf(QUIZ_DEALS.find((d) => d.id === "d01")!)).toBe(2);
  });
});

describe("pickQuiz", () => {
  it("returns QUIZ_SIZE distinct deals", () => {
    const q = pickQuiz(() => 0.5);
    expect(q).toHaveLength(QUIZ_SIZE);
    expect(new Set(q.map((d) => d.id)).size).toBe(QUIZ_SIZE);
  });
});

describe("verifyQuiz", () => {
  const ten = QUIZ_DEALS.slice(0, 10);
  const right = ten.map((d) => ({ id: d.id, answer: answerOf(d) }));
  it("accepts 10 correct", () => expect(verifyQuiz(right)).toBe(true));
  it("rejects one wrong", () => {
    const wrong = right.map((a, i) => (i === 3 ? { ...a, answer: a.answer === 0 ? 1 : 0 } : a));
    expect(verifyQuiz(wrong as typeof right)).toBe(false);
  });
  it("rejects duplicates, unknown ids and wrong length", () => {
    expect(verifyQuiz([...right.slice(0, 9), right[0]])).toBe(false);
    expect(verifyQuiz([...right.slice(0, 9), { id: "nope", answer: 0 }])).toBe(false);
    expect(verifyQuiz(right.slice(0, 9))).toBe(false);
  });
});
```

- [ ] **Step 3: Run** `cd api && npx vitest run src/lib/learn/quiz.test.ts` — Expected: FAIL.

- [ ] **Step 4: Implement**

```ts
// api/src/lib/learn/quiz.ts — «Кто выиграл?»: 10 random deals, answers, verification of a 10/10.
import { bestHand, cardKey, compareHands, parseCard, type Category } from "./hands";
import { QUIZ_DEALS, type QuizDealSource } from "./quiz-deals";

export const QUIZ_SIZE = 10;
export type QuizAnswer = 0 | 1 | 2 | "split";

export function evaluate(d: QuizDealSource) {
  const board = d.board.map(parseCard);
  return d.players.map((p) => bestHand([...p.cards.map(parseCard), ...board]));
}

export function answerOf(d: QuizDealSource): QuizAnswer {
  const hands = evaluate(d);
  let best = 0;
  for (let i = 1; i < hands.length; i++) if (compareHands(hands[i], hands[best]) > 0) best = i;
  const ties = hands.filter((h) => compareHands(h, hands[best]) === 0).length;
  return ties > 1 ? "split" : (best as 0 | 1 | 2);
}

export interface QuizDealDto {
  id: string;
  board: string[];
  players: { name: { ru: string; en: string }; seat: number; marker: "D" | "SB" | "BB" | null; cards: string[]; best: { category: Category; cards: string[] } }[];
  answer: QuizAnswer;
}

export function toDto(d: QuizDealSource): QuizDealDto {
  const hands = evaluate(d);
  return {
    id: d.id,
    board: [...d.board],
    players: d.players.map((p, i) => ({
      name: p.name, seat: p.seat, marker: p.marker ?? null, cards: [...p.cards],
      best: { category: hands[i].category, cards: hands[i].cards.map(cardKey) },
    })),
    answer: answerOf(d),
  };
}

/** Fisher–Yates over the pool; `rnd` is injectable for tests. */
export function pickQuiz(rnd: () => number = Math.random): QuizDealDto[] {
  const a = [...QUIZ_DEALS];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, QUIZ_SIZE).map(toDto);
}

const BY_ID = new Map(QUIZ_DEALS.map((d) => [d.id, d]));
/** True only for QUIZ_SIZE distinct pool deals, every answer correct. */
export function verifyQuiz(answers: { id: string; answer: QuizAnswer }[]): boolean {
  if (answers.length !== QUIZ_SIZE || new Set(answers.map((a) => a.id)).size !== QUIZ_SIZE) return false;
  return answers.every((a) => {
    const d = BY_ID.get(a.id);
    return !!d && answerOf(d) === a.answer;
  });
}
```

- [ ] **Step 5: Run** the test — Expected: PASS. If a deal fails validity, fix the deal data, not the test.
- [ ] **Step 6: Commit** `git commit -am "feat(api): quiz pool, picking and verification"` (add new files with `git add api/src/lib/learn`).

### Task 3: QUIZ points reason, routes, contracts

**Files:** Modify `api/prisma/schema.prisma` (enum `PointsReason`), Create `api/prisma/migrations/20261211120000_points_quiz/migration.sql`, Create `api/src/routes/learn.ts`, Modify `api/src/routes/me.ts`, `api/src/app.ts`, Create `api/src/contracts/learn.ts`, Modify `api/src/contracts/index.ts` and `api/src/contracts/contracts.test.ts`, Test `api/src/routes/me.test.ts` (extend).

- [ ] **Step 1: Schema + migration.** Add `QUIZ` to `enum PointsReason` and extend the key comment on `PointsEntry.key` with `| quiz:<user>`. Migration file:

```sql
-- Learn quiz: +10 once per user for the first 10/10
ALTER TYPE "PointsReason" ADD VALUE 'QUIZ';
```

Run `cd api && npx prisma generate`. Expected: client regenerated, no error.

- [ ] **Step 2: Failing route tests** — extend `api/src/routes/me.test.ts` following its existing setup (read the file first; it mocks prisma and signs a JWT). Add cases:

```ts
describe("POST /me/quiz", () => {
  it("400 on malformed body", async () => { /* body {answers: "x"} → 400 bad_request */ });
  it("returns {awarded:false} for a wrong set and does not touch points", async () => { /* 9 right + 1 wrong */ });
  it("grants +10 once for a correct 10/10 (key quiz:<user>)", async () => { /* expect applyPoints called with reason QUIZ, delta 10, key `quiz:${userId}` */ });
  it("403 for banned users", async () => { /* req.userBanned → 403 banned */ });
});
```

Write each case fully in the style of the surrounding tests (same fake prisma / supertest-like helper the file already uses). Run `npx vitest run src/routes/me.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement routes**

```ts
// api/src/routes/learn.ts — public learn data: GET /learn/quiz (10 random deals with answers).
import { Router } from "express";
import { pickQuiz } from "../lib/learn/quiz";

const router = Router();
router.get("/quiz", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ deals: pickQuiz() });
});
export default router;
```

In `api/src/app.ts`: `import learnRouter from "./routes/learn";` and `app.use("/learn", learnRouter);` next to `/points`.

In `api/src/routes/me.ts` add:

```ts
import { z } from "zod";
import { applyPoints } from "../lib/points/ledger";
import { verifyQuiz } from "../lib/learn/quiz";

export const QUIZ_POINTS = 10;
const quizBody = z.object({
  answers: z.array(z.object({ id: z.string().max(20), answer: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal("split")]) })).max(20),
});

// POST /me/quiz — re-checks a finished quiz; +10 once per user for the first 10/10
router.post("/quiz", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) { sendError(res, 403, "banned", "Banned users cannot earn points"); return; }
  const parsed = quizBody.safeParse(req.body);
  if (!parsed.success) { sendError(res, 400, "bad_request", "answers: [{id, answer}]"); return; }
  const userId = req.userId!;
  const perfect = verifyQuiz(parsed.data.answers);
  const result = await prisma.$transaction(async (tx) => {
    await grantSignupBonus(tx, userId);
    const awarded = perfect
      ? await applyPoints(tx, { userId, delta: QUIZ_POINTS, reason: "QUIZ", key: `quiz:${userId}` })
      : false;
    const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { points: true } });
    return { perfect, awarded, points: u.points };
  });
  res.json(result);
}));
```

(Check that `sendError`'s code names match those already used in the repo; reuse the existing bad-request code if it differs.)

- [ ] **Step 4: Contracts.** `api/src/contracts/learn.ts`:

```ts
// api/src/contracts/learn.ts — GET /learn/quiz (routes/learn.ts), POST /me/quiz (routes/me.ts).
import { z } from "zod";

const category = z.enum(["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush"]);
export const quizAnswerSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal("split")]);
export const quizDealSchema = z.object({
  id: z.string(),
  board: z.array(z.string()),
  players: z.array(z.object({
    name: z.object({ ru: z.string(), en: z.string() }),
    seat: z.int(),
    marker: z.enum(["D", "SB", "BB"]).nullable(),
    cards: z.array(z.string()),
    best: z.object({ category, cards: z.array(z.string()) }),
  })),
  answer: quizAnswerSchema,
});
export const quizSchema = z.object({ deals: z.array(quizDealSchema) });
export const quizResultSchema = z.object({ perfect: z.boolean(), awarded: z.boolean(), points: z.int() });
```

Register both in `contracts/index.ts` the way `markets.ts` schemas are registered (read the file), add a contract case in `contracts.test.ts` for `GET /learn/quiz` (no prisma needed), and run `npm run contracts` (or the script `web` uses: `npm --prefix ../api run contracts`) so `web/src/types/contracts.d.ts` gets `Quiz`, `QuizDeal`, `QuizResult`.

- [ ] **Step 5: Run** `cd api && npx vitest run && npx tsc --noEmit` — Expected: all PASS.
- [ ] **Step 6: Commit** `git add -A api web/src/types && git commit -m "feat(api): learn quiz endpoints and +10 QUIZ points"`

---

## Phase B — Web foundation

### Task 4: Content model, card tokens, glossary sort

**Files:** Create `web/src/content/learn/types.ts`, `web/src/lib/learn/cards.ts` (+ test), `web/src/lib/learn/glossary-sort.ts` (+ test).

- [ ] **Step 1: Types** (no test — compile-checked):

```ts
// web/src/content/learn/types.ts — «Обучение» content model. RU and EN modules of one page must have the SAME
// structure (section ids, block kinds, cards, numbers): only strings differ. content.test.ts enforces it.
export type CardCode = string; // "Ah", "Td", "2c"; "xx" = face-down card
export type CardState = "normal" | "dim" | "win";
export type CardSpec = CardCode | { c: CardCode; state: CardState };

/** Inline text: **bold**, [label](/learn/omaha) links, {Ah} = inline CardChip. */
export type Rich = string;

export type Level = "beginner" | "intermediate" | "advanced";

export interface Seat {
  pos: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  stack?: string;
  bet?: string;
  marker?: "D" | "SB" | "BB";
  state?: "normal" | "active" | "folded" | "winner";
  cards: CardSpec[];
}

export type Block =
  | { t: "p"; text: Rich }
  | { t: "h3"; text: string }
  | { t: "list"; ordered?: boolean; items: Rich[] }
  | { t: "cards"; cards: CardSpec[]; caption?: Rich; size?: "sm" | "md" | "lg" }
  | { t: "table"; head: string[]; rows: Rich[][]; caption?: Rich }
  | { t: "pokerTable"; street?: string; pot?: string; board: CardSpec[]; seats: Seat[]; caption?: Rich }
  | { t: "callout"; tone: "tip" | "warn" | "note"; title?: string; text: Rich }
  | { t: "grid"; items: { title: string; text: Rich; value?: string }[] }
  | { t: "steps"; items: { title: string; text: Rich }[] }
  | { t: "handRanks"; rows: { name: string; cards: CardSpec[]; text: Rich; odds?: string }[] }
  | { t: "quizBanner" };

export interface Section { id: string; title: string; blocks: Block[] }

export interface LearnPage {
  slug: string;
  title: string;
  /** Second-language name under the h1 (RU page: English name). */
  subtitle?: string;
  level: Level;
  minutes: number;
  lead: Rich;
  heroCards?: CardSpec[];
  sections: Section[];
  faq: { q: string; a: Rich }[];
  related: string[]; // learn slugs
  seo: { title: string; description: string };
}

export type GlossaryCategory = "actions" | "table" | "hands" | "games" | "tournaments" | "slang";

export interface GlossaryTerm {
  slug: string; // "gutshot"
  en: string; // headword, e.g. "Gutshot"
  ru: string; // Russian name, small
  cat: GlossaryCategory;
  def: { ru: Rich; en: Rich };
  also?: string[]; // synonyms (searchable)
  see?: string[]; // term slugs
  rules?: string[]; // learn page slugs
  example?: { cards: CardSpec[]; caption: { ru: Rich; en: Rich } };
  /** Rich term page (Gutshot): sections per locale; absent → generic term page. */
  page?: { ru: Section[]; en: Section[]; faq: { ru: LearnPage["faq"]; en: LearnPage["faq"] } };
}
```

- [ ] **Step 2: Failing tests** for helpers:

```ts
// web/src/lib/learn/cards.test.ts
import { describe, it, expect } from "vitest";
import { parseCardCode, splitRich, cardCodesOf } from "./cards";

describe("parseCardCode", () => {
  it("rank and suit", () => expect(parseCardCode("Td")).toEqual({ rank: "10", suit: "diamonds", down: false }));
  it("face down", () => expect(parseCardCode("xx")).toEqual({ rank: "", suit: "spades", down: true }));
  it("throws on junk", () => expect(() => parseCardCode("Zz")).toThrow());
});
describe("splitRich", () => {
  it("splits cards, bold and links", () => {
    expect(splitRich("флеш {Ah}{Kh} и **натс**, см. [Омаха](/learn/omaha)")).toEqual([
      { k: "text", v: "флеш " }, { k: "card", v: "Ah" }, { k: "card", v: "Kh" }, { k: "text", v: " и " },
      { k: "bold", v: "натс" }, { k: "text", v: ", см. " }, { k: "link", v: "Омаха", href: "/learn/omaha" },
    ]);
  });
});
describe("cardCodesOf", () => {
  it("collects every card of a block", () => {
    expect(cardCodesOf({ t: "pokerTable", board: ["Ks", { c: "9h", state: "win" }], seats: [{ pos: 1, name: "A", cards: ["Ah", "xx"] }] })).toEqual(["Ks", "9h", "Ah"]);
  });
});
```

```ts
// web/src/lib/learn/glossary-sort.test.ts
import { describe, it, expect } from "vitest";
import { sortKey, matches } from "./glossary-sort";

describe("sortKey", () => {
  it("ignores spaces, hyphens, slashes and case", () => {
    expect(["Omaha / PLO", "Omaha Hi-Lo", "Off-suit"].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))).toEqual(["Off-suit", "Omaha Hi-Lo", "Omaha / PLO"]);
  });
  it("digits first", () => expect(sortKey("2-7 Triple Draw") < sortKey("Ace")).toBe(true));
});
describe("matches", () => {
  const t = { en: "Gutshot", ru: "Гатшот", also: ["Belly buster", "Inside straight draw"] };
  it.each(["gut", "ГАТ", "inside", "belly"])("%s", (q) => expect(matches(t, q)).toBe(true));
  it("misses", () => expect(matches(t, "flush")).toBe(false));
});
```

- [ ] **Step 3: Run** `cd web && npx vitest run src/lib/learn` — FAIL.
- [ ] **Step 4: Implement**

```ts
// web/src/lib/learn/cards.ts — card codes ("Ah", "xx") and inline rich text ({Ah}, **bold**, [a](/b)).
import type { Block, CardSpec } from "@/content/learn/types";

export type SuitName = "spades" | "hearts" | "diamonds" | "clubs";
const SUITS: Record<string, SuitName> = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };

export function parseCardCode(code: string): { rank: string; suit: SuitName; down: boolean } {
  if (code === "xx") return { rank: "", suit: "spades", down: true };
  const m = /^([2-9TJQKA])([shdc])$/.exec(code);
  if (!m) throw new Error(`bad card code ${code}`);
  return { rank: m[1] === "T" ? "10" : m[1], suit: SUITS[m[2]], down: false };
}

export const specCode = (s: CardSpec) => (typeof s === "string" ? s : s.c);
export const specState = (s: CardSpec) => (typeof s === "string" ? "normal" : s.state);

export type RichPart = { k: "text" | "bold" | "card"; v: string } | { k: "link"; v: string; href: string };
const RX = /\{([2-9TJQKA][shdc])\}|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
export function splitRich(s: string): RichPart[] {
  const out: RichPart[] = [];
  let last = 0;
  for (const m of s.matchAll(RX)) {
    if (m.index! > last) out.push({ k: "text", v: s.slice(last, m.index) });
    if (m[1]) out.push({ k: "card", v: m[1] });
    else if (m[2]) out.push({ k: "bold", v: m[2] });
    else out.push({ k: "link", v: m[3], href: m[4] });
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push({ k: "text", v: s.slice(last) });
  return out;
}

/** Face-up cards a block shows (for the no-duplicate check). Inline {Ah} in text is not counted. */
export function cardCodesOf(b: Block): string[] {
  const list: CardSpec[] =
    b.t === "cards" ? b.cards
    : b.t === "pokerTable" ? [...b.board, ...b.seats.flatMap((s) => s.cards)]
    : [];
  return list.map(specCode).filter((c) => c !== "xx");
}
```

```ts
// web/src/lib/learn/glossary-sort.ts — glossary order (letter by letter, ignoring spaces/hyphens/slashes) and search.
export const sortKey = (s: string) => s.toLowerCase().replace(/[\s\-/]+/g, "");
export function matches(t: { en: string; ru: string; also?: string[] }, q: string): boolean {
  const n = q.trim().toLowerCase();
  if (!n) return true;
  return [t.en, t.ru, ...(t.also ?? [])].some((x) => x.toLowerCase().includes(n));
}
```

- [ ] **Step 5: Run** tests — PASS. **Commit** `feat(web): learn content model, card tokens, glossary sort`.

### Task 5: Card and table components

**Files:** Create `web/src/components/learn/playing-card.tsx`, `card-chip.tsx`, `poker-table.tsx`, `hand-rank-row.tsx`, `game-tile.tsx`.

- [ ] **Step 1:** Read the Doop components (`get_component` for `PlayingCard`, `CardChip`, `PokerTable`, `TableSeat`, `HandRankRow`, `GameTile`; canvas `xokAQoqFkI`, agent_name "Claude") and port template + CSS to React + Tailwind v4, using the site's existing CSS variables (see `web/src/app/globals.css`; never hard-code a palette). Props mirror the Doop props:

```ts
// playing-card.tsx
export function PlayingCard(p: { code: CardCode; size?: "sm" | "md" | "lg"; state?: CardState; className?: string }): JSX.Element
// card-chip.tsx — inline, used by RichText for {Ah}
export function CardChip(p: { code: CardCode }): JSX.Element
// poker-table.tsx — wide ≥ md, compact below md (CSS only, no JS); seats by pos 1..6 as described in the TableSeat doc
export function PokerTable(p: { street?: string; pot?: string; board: CardSpec[]; seats: Seat[] }): JSX.Element
// hand-rank-row.tsx
export function HandRankRow(p: { place: number; name: string; cards: CardSpec[]; text: React.ReactNode; odds?: string }): JSX.Element
// game-tile.tsx
export function GameTile(p: { href: string; tone: "green" | "blue" | "red" | "violet"; name: string; text: string; meta: string; cards: CardSpec[] }): JSX.Element
```

Suit glyphs ♠♥♦♣, red for hearts/diamonds; `aria-label` on every card («туз червей» / «ace of hearts» via `useTranslations("learn.cards")`, add keys in Task 7). Face-down cards use the PokerLife back from the Doop component.

- [ ] **Step 2:** Add a temporary story route is NOT allowed; instead verify in Task 9 on real pages. Run `cd web && npx tsc --noEmit && npx eslint src/components/learn` — Expected: clean.
- [ ] **Step 3: Commit** `feat(web): learn card, table, hand-rank and game-tile components`.

### Task 6: Block renderer, rich text, TOC, FAQ, page view

**Files:** Create `web/src/components/learn/rich-text.tsx`, `blocks.tsx`, `page-toc.tsx`, `faq.tsx`, `learn-page-view.tsx`.

- [ ] **Step 1: RichText**

```tsx
// web/src/components/learn/rich-text.tsx
import { Link } from "@/i18n/navigation";
import { splitRich } from "@/lib/learn/cards";
import { CardChip } from "./card-chip";

export function RichText({ text }: { text: string }) {
  return (
    <>
      {splitRich(text).map((p, i) =>
        p.k === "card" ? <CardChip key={i} code={p.v} />
        : p.k === "bold" ? <strong key={i} className="font-semibold text-foreground">{p.v}</strong>
        : p.k === "link" ? <Link key={i} href={p.href} className="text-brand underline-offset-2 hover:underline">{p.v}</Link>
        : <span key={i}>{p.v}</span>,
      )}
    </>
  );
}
```

- [ ] **Step 2: Blocks** — `blocks.tsx` exports `Blocks({ blocks }: { blocks: Block[] })` with one `switch (b.t)` rendering each kind; styles taken from the desktop frames (read `hbV_WtO62y` and `gjdEIEa7nM` with `get_frame` for the CSS of tables, callouts, grids, steps). Tables: real `<table>` at ≥ md, stacked cards below md (as in the mobile frames). `quizBanner` renders the quiz CTA linking to `/learn/quiz`.
- [ ] **Step 3: TOC + FAQ** — `page-toc.tsx`: sticky sidebar list of section ids at ≥ lg (with «Читать N мин» and level as in the frames), a `<details>` dropdown below lg. `faq.tsx`: `<details>` accordion (first open), all answers in the DOM; also emits FAQPage JSON-LD through the existing `web/src/components/seo/json-ld.tsx` (read it for the API).
- [ ] **Step 4: LearnPageView** — `learn-page-view.tsx` composes: eyebrow «Правила игр · {level} · {minutes} мин» (`learn.level.*`, `learn.minutes`), h1 + subtitle, lead, hero cards, TOC, sections (`<section id>` + h2 + `Blocks`), FAQ, related pages (GameTile row). Server component.
- [ ] **Step 5:** `npx tsc --noEmit && npx eslint src/components/learn` clean. **Commit** `feat(web): learn block renderer and page layout`.

### Task 7: Registry, messages, routes, sitemap

**Files:** Create `web/src/content/learn/registry.ts`, the `app/[locale]/learn/**` pages, Modify `messages/ru.json`, `messages/en.json`, `web/src/lib/sitemap.ts`.

- [ ] **Step 1: Registry**

```ts
// web/src/content/learn/registry.ts — the list of learn pages and their loaders (static imports keep pages static).
import type { LearnPage } from "./types";
import type { Locale } from "@/lib/seo";

export const GAME_SLUGS = [
  "texas-holdem", "omaha", "omaha-hi-lo", "short-deck", "seven-card-stud", "five-card-stud", "razz",
  "2-7-triple-draw", "badugi", "ofc", "horse", "8-game", "stud-hi-lo", "big-o", "2-7-single-draw", "2-7-ofc",
  "taiwanese", "bomb-pots", "big-bet-mix", "dealers-choice",
] as const;
export type GameSlug = (typeof GAME_SLUGS)[number];
export const PAGE_SLUGS = [...GAME_SLUGS, "hand-rankings"] as const;
export type PageSlug = (typeof PAGE_SLUGS)[number];

const loaders: Record<Locale, Record<PageSlug, () => Promise<{ default: LearnPage }>>> = {
  ru: Object.fromEntries(PAGE_SLUGS.map((s) => [s, () => import(`./ru/${s}`)])) as never,
  en: Object.fromEntries(PAGE_SLUGS.map((s) => [s, () => import(`./en/${s}`)])) as never,
};
export async function loadPage(locale: Locale, slug: string): Promise<LearnPage | null> {
  const l = loaders[locale]?.[slug as PageSlug];
  return l ? (await l()).default : null;
}
```

(If the bundler rejects template-literal dynamic imports, write the 21×2 imports out explicitly.)

- [ ] **Step 2: Messages** — add `"nav.learn": "Обучение" / "Learn"` and a `learn` namespace with: `title`, `subtitle`, `eyebrow` («Правила игр» / «Game rules»), `level.beginner|intermediate|advanced` («Новичкам / Средний уровень / Продвинутым», «Beginner / Intermediate / Advanced»), `minutes` («{n} мин» / «{n} min»), `toc`, `faq`, `related`, `quiz.*` (all quiz screen strings from frames IJ4p7Z0fBH/H4DP2isPDv/SVhVggQ6cc: progress «Раздача {n} из 10», «Кто выиграл?», «Банк делится поровну», result lines, «+10 очков», sign-in prompt), `hand.*` (9 category names), `glossary.*` (title, search placeholder, category names, «Также:», «См. также:», «Правила:», counters with ICU plurals: `{count, plural, one {# термин} few {# термина} many {# терминов} other {# термина}}`), `cards.*` (rank/suit names for aria-labels). Keep both files in the same key order.

- [ ] **Step 3: Routes** — read `web/node_modules/next/dist/docs/` on `generateStaticParams` and dynamic params first. Pattern for `app/[locale]/learn/[game]/page.tsx`:

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { GAME_SLUGS, loadPage } from "@/content/learn/registry";
import { LearnPageView } from "@/components/learn/learn-page-view";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; game: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return GAME_SLUGS.map((game) => ({ game })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, game } = await params;
  const page = await loadPage(locale as Locale, game);
  if (!page) return {};
  return pageMetadata({ locale: locale as Locale, path: `/learn/${game}`, title: page.seo.title, description: page.seo.description });
}

export default async function GamePage({ params }: Props) {
  const { locale, game } = await params;
  setRequestLocale(locale);
  const page = await loadPage(locale as Locale, game);
  if (!page) notFound();
  return <LearnPageView page={page} />;
}
```

`hand-rankings/page.tsx` — same with fixed slug. `page.tsx` (hub) — renders from `ru/hub.ts` / `en/hub.ts` (Task 10) with `GameTile`s for all 20 games (tone, meta from each page's `level` + `minutes` via the registry so the hub never drifts). Quiz and glossary routes come in Tasks 8 and 11.

- [ ] **Step 4: Sitemap** — in `web/src/lib/sitemap.ts` add `localizedEntries` for `/learn`, `/learn/hand-rankings`, `/learn/quiz`, `/learn/glossary`, every `/learn/<game>` and every `/learn/glossary/<term>` (import `GAME_SLUGS` and `GLOSSARY` slugs); extend `sitemap.test.ts` with one assertion that `/learn/omaha` and `/learn/glossary/gutshot` are present.
- [ ] **Step 5:** `npx vitest run && npx tsc --noEmit` (pages will fail to import missing content until Phase C: create placeholder `ru/` and `en/` modules for `texas-holdem` only and keep the rest of `GAME_SLUGS` commented until their content lands — uncomment per content task). **Commit** `feat(web): learn routes, registry, messages, sitemap`.

### Task 8: Quiz page

**Files:** Create `web/src/hooks/use-quiz.ts`, `web/src/components/learn/quiz-option.tsx`, `web/src/components/learn/quiz.tsx` (QuizProgress), `web/src/app/[locale]/learn/quiz/page.tsx`, `quiz-view.tsx`; Test `web/src/lib/learn/quiz-state.test.ts` + `web/src/lib/learn/quiz-state.ts`.

- [ ] **Step 1: Failing reducer test** — the quiz flow is a pure reducer:

```ts
// web/src/lib/learn/quiz-state.test.ts
import { describe, it, expect } from "vitest";
import { initQuiz, quizReducer } from "./quiz-state";

const deals = Array.from({ length: 10 }, (_, i) => ({ id: `d${i}`, answer: (i % 3) as 0 | 1 | 2 }));

describe("quiz reducer", () => {
  it("answering shows the result of that deal", () => {
    const s = quizReducer(initQuiz(deals), { type: "answer", answer: 0 });
    expect(s.phase).toBe("reveal");
    expect(s.results).toEqual([true]);
  });
  it("timeout counts as wrong", () => {
    const s = quizReducer(initQuiz(deals), { type: "timeout" });
    expect(s.results).toEqual([false]);
  });
  it("next after the 10th goes to done with score", () => {
    let s = initQuiz(deals);
    for (const d of deals) { s = quizReducer(s, { type: "answer", answer: d.answer }); s = quizReducer(s, { type: "next" }); }
    expect(s.phase).toBe("done");
    expect(s.results.filter(Boolean)).toHaveLength(10);
    expect(s.answers).toHaveLength(10);
  });
});
```

- [ ] **Step 2: Implement** `quiz-state.ts`:

```ts
// web/src/lib/learn/quiz-state.ts — «Кто выиграл?» flow: question → reveal → … → done.
export type Answer = 0 | 1 | 2 | "split";
export interface QuizState {
  deals: { id: string; answer: Answer }[];
  index: number;
  phase: "question" | "reveal" | "done";
  picked: Answer | null;
  results: boolean[];
  answers: { id: string; answer: Answer | null }[];
}
export type QuizAction = { type: "answer"; answer: Answer } | { type: "timeout" } | { type: "next" };

export const initQuiz = (deals: QuizState["deals"]): QuizState =>
  ({ deals, index: 0, phase: "question", picked: null, results: [], answers: [] });

export function quizReducer(s: QuizState, a: QuizAction): QuizState {
  if (a.type === "answer" || a.type === "timeout") {
    if (s.phase !== "question") return s;
    const deal = s.deals[s.index];
    const picked = a.type === "answer" ? a.answer : null;
    return { ...s, phase: "reveal", picked, results: [...s.results, picked === deal.answer], answers: [...s.answers, { id: deal.id, answer: picked }] };
  }
  if (s.phase !== "reveal") return s;
  return s.index + 1 >= s.deals.length
    ? { ...s, phase: "done" }
    : { ...s, index: s.index + 1, phase: "question", picked: null };
}
```

Run `npx vitest run src/lib/learn/quiz-state.test.ts` — PASS.

- [ ] **Step 3: Hook** `use-quiz.ts`: `useQuizDeals()` = `useQuery({ queryKey: ["learn","quiz"], queryFn: () => apiFetch<Quiz>("/learn/quiz", { cache: "no-store" }), staleTime: Infinity })` with a «Сыграть ещё» that calls `refetch`; `useSubmitQuiz()` = mutation `POST /me/quiz` with `{ answers }` (only answered entries; skip when not signed in), on success update `MY_POINTS_KEY` like `useCheckin` in `web/src/hooks/use-points.ts`.
- [ ] **Step 4: UI** — port `QuizOption` and `QuizProgress` from Doop; `quiz-view.tsx` (client) renders the three screens of the frames: question (PokerTable with board + 3 seats, cards of all three face up, 3 `QuizOption`s + «Банк делится поровну» pill, 15 s countdown that dispatches `timeout`), reveal (correct/wrong states, each player's best five via `best.cards` with dim/win states and `learn.hand.<category>`, «Дальше»), done (score, per-deal segments with «Разбор →» back to that deal, +10 message when `awarded`, sign-in CTA for guests, «Ещё раз»). Player names come from `name[locale]`.
- [ ] **Step 5:** `npx tsc --noEmit && npx eslint src` clean. **Commit** `feat(web): learn quiz with +10 for the first 10/10`.

### Task 9: Navigation — header item, mobile ☰ menu, 4-tab bar

**Files:** Modify `web/src/components/header.tsx`, `web/src/components/mobile-tab-bar.tsx`, Create `web/src/components/mobile-menu.tsx`; Test: extend `web/src/lib/derive.test.ts` only if `isNavActive` changes.

- [ ] **Step 1:** `NAV_ITEMS` gets `{ key: "learn", href: "/learn" }` after predictions. Check the 768–1279 px header still fits (the comment in `header.tsx` explains the squeeze): run the app (Task 15) at 768 and 1024 px.
- [ ] **Step 2:** `mobile-tab-bar.tsx`: remove the predictions tab (4 tabs, matching Doop TabBar).
- [ ] **Step 3:** `mobile-menu.tsx`: a right-side `Sheet` (existing `web/src/components/ui/sheet.tsx`, controlled state, no SheetTrigger — see project memory) opened by a ☰ button (`md:hidden`, 40 px tap target, 24 px `Menu` icon) placed in the header's right group. Contents per frame `Yt1uKMrYvA` (read it): Прогнозы with points balance (`useMyPoints`), Обучение, Партнёрам (`/partners`), Сообщить о проблеме (open the existing feedback form — find how the footer opens it in `web/src/components/site-footer.tsx` / `web/src/components/feedback`), RU/EN (`LocaleSwitcher`), theme (`ThemeToggle`), profile + daily check-in (`PointsChip` / `useCheckin`), guest → «Войти». Close on navigation.
- [ ] **Step 4:** `npx tsc --noEmit && npx eslint src` clean. **Commit** `feat(web): «Обучение» in the header, mobile ☰ menu, 4-tab bar`.

---

## Phase C — Content (RU + EN)

**Rules for every content task (give these to each implementer):**
1. Read the desktop frame with `get_frame` (agent_name "Claude"); read the mobile frame only to confirm nothing extra exists there. Transcribe **all** text and every example faithfully into `web/src/content/learn/ru/<slug>.ts` as a `LearnPage` (`export default page satisfies LearnPage`). Cards from `PlayingCard`/`CardChip`/`TableSeat` props: rank + suit → code (`10`→`T`); a component without `rank` is `A`, without `suit` is `hearts` (Doop defaults); `face="down"` → `"xx"`; `state` kept.
2. Then write `en/<slug>.ts` with the **identical structure** (same section ids, block kinds/order, cards, numbers, seat data) — only strings translated. Own natural English, standard poker terms as on pokernews.com (e.g. «бринг-ин» bring-in, «скуп» scoop, «натс» the nuts, «комплит» complete). Never copy PokerNews text.
3. Don't add, drop or «improve» facts while porting. If a frame looks wrong, keep it and list it in the report.
4. Uncomment the slug in `GAME_SLUGS`/`PAGE_SLUGS` (registry), run `cd web && npx vitest run src/content && npx tsc --noEmit`, commit `content(learn): <slug> RU+EN`.

### Task 10: Content test + hub + Hold'em + hand rankings

**Files:** Create `web/src/content/learn/content.test.ts`, `ru|en/hub.ts`, `ru|en/texas-holdem.ts`, `ru|en/hand-rankings.ts`.

- [ ] **Step 1: Content test (write first)**

```ts
// web/src/content/learn/content.test.ts — every page: valid cards, no face-up card twice in one block, RU/EN parity.
import { describe, it, expect } from "vitest";
import { PAGE_SLUGS, loadPage } from "./registry";
import { cardCodesOf, parseCardCode, specCode } from "@/lib/learn/cards";
import type { Block, LearnPage } from "./types";

const strip = (p: LearnPage) => JSON.stringify(p, (k, v) => (typeof v === "string" && !["t", "c", "state", "id", "tone", "size", "marker", "pos"].includes(k) && !/^[2-9TJQKAx][shdcx]$/.test(v) ? "" : v));
const allCards = (b: Block) => b.t === "cards" ? b.cards : b.t === "pokerTable" ? [...b.board, ...b.seats.flatMap((s) => s.cards)] : b.t === "handRanks" ? b.rows.flatMap((r) => r.cards) : [];

describe.each(PAGE_SLUGS)("%s", (slug) => {
  it("RU and EN have the same structure and cards", async () => {
    const [ru, en] = await Promise.all([loadPage("ru", slug), loadPage("en", slug)]);
    expect(ru && en).toBeTruthy();
    expect(strip(en!)).toBe(strip(ru!));
  });
  it("cards are valid and no face-up card repeats inside a block", async () => {
    const p = (await loadPage("ru", slug))!;
    for (const s of p.sections) for (const b of s.blocks) {
      for (const c of allCards(b)) expect(() => parseCardCode(specCode(c))).not.toThrow();
      const codes = cardCodesOf(b);
      expect(new Set(codes).size, `${s.id}: duplicate card`).toBe(codes.length);
    }
  });
  it("section ids unique, related slugs exist", async () => {
    const p = (await loadPage("ru", slug))!;
    expect(new Set(p.sections.map((s) => s.id)).size).toBe(p.sections.length);
    for (const r of p.related) expect(PAGE_SLUGS as readonly string[]).toContain(r);
  });
});
```

(`handRanks` rows each show a separate hand, so duplicates are checked per row only — `cardCodesOf` ignores `handRanks`; fine.)

- [ ] **Step 2:** Port `texas-holdem` (hbV_WtO62y), `hand-rankings` (gjdEIEa7nM) and the hub texts (XrvYXOgsJD: hero, «С чего начать», common rules, glossary teaser, quiz banner) following the content rules. Run tests — PASS.
- [ ] **Step 3: Visual check:** `cd web && npm run dev` (API on :4000 per `web/README.md`), open `/ru/learn`, `/ru/learn/texas-holdem`, `/ru/learn/hand-rankings`, `/en/learn/texas-holdem` at 1280 px and 390 px in Chrome (claude-in-chrome, own tab), compare with the frames' screenshots (`get_frame_screenshot`), fix component/style gaps in Phase B components. **Commit.**

### Tasks 11a–11e: Game pages (run in parallel, one implementer each, disjoint files)

- [ ] **11a:** `omaha`, `omaha-hi-lo`, `short-deck`, `seven-card-stud`
- [ ] **11b:** `five-card-stud`, `razz`, `2-7-triple-draw`, `badugi`
- [ ] **11c:** `ofc`, `horse`, `8-game`
- [ ] **11d:** `stud-hi-lo`, `big-o`, `2-7-single-draw`, `2-7-ofc`
- [ ] **11e:** `taiwanese`, `bomb-pots`, `big-bet-mix`, `dealers-choice`

Each: content rules above, frame IDs from the frame map; only the registry lines for its own slugs change (merge conflicts there are trivial — one line per slug). Run `npx vitest run src/content` before each commit.

### Task 12: Glossary data, index page, term pages

**Files:** Create `web/src/content/learn/glossary.ts`, `web/src/components/learn/glossary-view.tsx`, `term-view.tsx`, `web/src/app/[locale]/learn/glossary/page.tsx`, `[term]/page.tsx`; Test `web/src/content/learn/glossary.test.ts`.

- [ ] **Step 1: Failing test**

```ts
// web/src/content/learn/glossary.test.ts
import { describe, it, expect } from "vitest";
import { GLOSSARY } from "./glossary";
import { PAGE_SLUGS } from "./registry";
import { sortKey } from "@/lib/learn/glossary-sort";
import { cardCodesOf } from "@/lib/learn/cards";

describe("glossary", () => {
  it("255 terms, unique slugs", () => {
    expect(GLOSSARY.length).toBe(255);
    expect(new Set(GLOSSARY.map((t) => t.slug)).size).toBe(GLOSSARY.length);
  });
  it("sorted by sortKey", () => {
    const keys = GLOSSARY.map((t) => sortKey(t.en));
    expect([...keys].sort((a, b) => a.localeCompare(b))).toEqual(keys);
  });
  it("category counts match the design", () => {
    const n = (c: string) => GLOSSARY.filter((t) => t.cat === c).length;
    expect([n("actions"), n("table"), n("hands"), n("games"), n("tournaments"), n("slang")]).toEqual([45, 42, 57, 18, 35, 58]);
  });
  it("links resolve", () => {
    const slugs = new Set(GLOSSARY.map((t) => t.slug));
    for (const t of GLOSSARY) {
      for (const s of t.see ?? []) expect(slugs.has(s), `${t.slug} → ${s}`).toBe(true);
      for (const r of t.rules ?? []) expect([...PAGE_SLUGS, "learn"] as string[]).toContain(r);
    }
  });
  it("every term has both definitions; examples have no duplicate cards", () => {
    for (const t of GLOSSARY) {
      expect(t.def.ru && t.def.en, t.slug).toBeTruthy();
      if (t.example) {
        const c = cardCodesOf({ t: "cards", cards: t.example.cards });
        expect(new Set(c).size, t.slug).toBe(c.length);
      }
    }
  });
});
```

(`rules` may point to `"learn"` for the hub's common rules — e.g. Ante.)

- [ ] **Step 2: Data** — transcribe all 255 cards from `OPK4V8rqib` (headword, Russian name, category chip, definition, «Также», «См. также», «Правила», example cards) in frame order; write `def.en` for each (own words). Gutshot gets `page` from `kTcuI6mcBJ` (sections + FAQ, RU and EN). Split the work in two implementers by letter range (A–K, L–Z+digits) into two files `glossary-a-k.ts`, `glossary-l-z.ts` concatenated in `glossary.ts` if running in parallel.
- [ ] **Step 3: Pages** — `glossary/page.tsx` (server) renders all terms; `glossary-view.tsx` (client) does search (`matches`), category filter chips with counts, A–Z rail (disabled letters without terms), sticky aside «Чаще всего ищут» (fixed list from the frame) and «Термин дня» (`GLOSSARY[dayOfYear % length]`). `[term]/page.tsx` with `generateStaticParams` over all slugs, `dynamicParams = false`: `term-view.tsx` renders headword, Russian name, synonyms, definition, example cards, rich `page` sections via `Blocks` when present, «См. также», «Правила», prev/next by sort order, DefinedTerm JSON-LD. Metadata title «{en} — {ru}: что это в покере» / «{en} — poker term meaning».
- [ ] **Step 4:** Tests PASS, `tsc` clean, visual check of `/ru/learn/glossary`, `/ru/learn/glossary/gutshot`, `/en/learn/glossary/air` at 1280/390 px. **Commit** `content(learn): glossary 255 terms + term pages`.

---

## Phase D — Verify and hand off

### Task 13: Full verification

- [ ] `cd api && npx vitest run && npx tsc --noEmit` — all PASS.
- [ ] `cd web && npx vitest run && npx tsc --noEmit && npx eslint src && npm run build` — all PASS; build output lists the static learn routes (21 pages × 2 locales + 255 terms × 2).
- [ ] Local run (dev DB, `api` + `web`): sign in, play the quiz to 10/10 (use the reveal answers), check balance +10 in the header; play again 10/10 → no second award; guest flow shows the sign-in prompt. Mobile 390 px: ☰ menu opens, 4 tabs, every learn page readable without horizontal scroll.
- [ ] Use superpowers:requesting-code-review for a final review of the branch; fix findings.
- [ ] Push `feat/learn`, give the owner the compare link; owner merges (prod migration `points_quiz` runs on deploy via `prisma migrate deploy`).

## Self-review notes

- Spec coverage: hub ✔ (T7/T10), 20 games ✔ (T10/T11), hand rankings ✔ (T10), quiz +10 once ✔ (T2/T3/T8), glossary 255 + term pages ✔ (T12), nav + ☰ + 4 tabs ✔ (T9), RU+EN ✔ (Phase C rules), SEO/sitemap ✔ (T6 FAQ JSON-LD, T7 sitemap, T12 DefinedTerm).
- Names used consistently: `LearnPage`, `Block`, `CardSpec`, `GAME_SLUGS`, `PAGE_SLUGS`, `loadPage`, `GLOSSARY`, `pickQuiz`, `verifyQuiz`, `answerOf`, `QUIZ_SIZE`, `quizReducer`, `initQuiz`.
