// api/src/lib/learn/quiz.ts — the quiz engine: 10 deals per run, answers and reasons, verification of a 10/10. It runs
// any game of quiz-games.ts (hold'em, Omaha, short deck, razz); every `game` parameter defaults to hold'em.
//
// Every request transforms its base deals (quiz-deals.ts): the three hands move between the seats and the suits are
// remapped (s→h…). Neither changes who wins, but the answer is recomputed with the evaluator anyway. The transform is
// written into the deal id («d07-201-hsdc» = base deal, which base hand sits at seats 0/1/2, the images of s/h/d/c),
// so POST /me/quiz needs no session or signature: it rebuilds each deal from the pool and the id and grades the
// answers itself. A signature would add nothing, because GET already sends the answers for the instant reveal.
// Only ids in the issued form are accepted (a bare «d07» is not). A run never repeats a base deal: pickQuiz draws ten
// distinct ones and verifyQuiz rejects a set that names one base deal twice, under any transform.
import type { Hand } from "./hands";
import type { QuizDealSource, QuizLevel } from "./quiz-deals";
import { GAMES, QUIZ_GAMES, holdemHands, type QuizCategory, type QuizGame, type QuizReason } from "./quiz-games";

export const QUIZ_SIZE = 10;
export type QuizAnswer = 0 | 1 | 2 | "split";

/** Hold'em: each player's best five of seven. */
export const evaluate = (d: QuizDealSource): Hand[] => holdemHands(d);

const answerFrom = (winners: number[]): QuizAnswer => (winners.length > 1 ? "split" : (winners[0] as 0 | 1 | 2));

export function answerOf(d: QuizDealSource, game: QuizGame = "holdem"): QuizAnswer {
  return answerFrom(GAMES[game].grade(d).winners);
}

/** Why the pot went where it did: the winner against the best losing hand, or why the tie. */
export function reasonOf(d: QuizDealSource, game: QuizGame = "holdem"): QuizReason {
  return GAMES[game].grade(d).reason;
}

// ---- per-request transform -------------------------------------------------------------------------------------------

const SUITS = "shdc";
export interface DealTransform {
  /** perm[k] = index of the base hand that sits at player k. */
  perm: [number, number, number];
  /** Image of "shdc": "hsdc" swaps spades and hearts. */
  suits: string;
}

const isPerm = (xs: string, of: string) => xs.length === of.length && [...of].every((c) => xs.includes(c));

export const dealId = (base: string, t: DealTransform) => `${base}-${t.perm.join("")}-${t.suits}`;

/**
 * «d07-201-hsdc» → base id + transform. Null for anything else, a bare base id («d07») included, and for an id of
 * another game's pool.
 */
export function parseDealId(id: string, game: QuizGame = "holdem"): { base: QuizDealSource; t: DealTransform } | null {
  const [baseId, perm, suits, ...rest] = id.split("-");
  const base = POOLS[game].byId.get(baseId);
  if (!base || rest.length) return null;
  if (!perm || !suits || !isPerm(perm, "012") || !isPerm(suits, SUITS)) return null;
  return { base, t: { perm: [...perm].map(Number) as DealTransform["perm"], suits } };
}

/** Moves the base hands to new seats (names, seats and markers stay put) and remaps suits. */
export function transformDeal(d: QuizDealSource, t: DealTransform): QuizDealSource {
  const card = (c: string) => c[0] + t.suits[SUITS.indexOf(c[1])];
  return {
    id: dealId(d.id, t),
    level: d.level,
    board: d.board.map(card),
    players: d.players.map((p, k) => ({ ...p, cards: d.players[t.perm[k]].cards.map(card) })) as QuizDealSource["players"],
  };
}

// ---- DTO ---------------------------------------------------------------------------------------------------------------

export interface QuizDealDto {
  id: string;
  board: string[];
  players: { name: { ru: string; en: string }; seat: number; marker: "D" | "SB" | "BB" | null; cards: string[]; best: { category: QuizCategory; cards: string[] } }[];
  answer: QuizAnswer;
  winners: number[];
  reason: QuizReason;
}

export function toDto(d: QuizDealSource, game: QuizGame = "holdem"): QuizDealDto {
  const g = GAMES[game].grade(d);
  return {
    id: d.id,
    board: [...d.board],
    players: d.players.map((p, i) => ({ name: p.name, seat: p.seat, marker: p.marker ?? null, cards: [...p.cards], best: g.best[i] })),
    answer: answerFrom(g.winners),
    winners: g.winners,
    reason: g.reason,
  };
}

// ---- a run -------------------------------------------------------------------------------------------------------------

interface Pool {
  byId: Map<string, QuizDealSource>;
  /** Base winners, computed once. */
  base: { d: QuizDealSource; answer: QuizAnswer }[];
}
const POOLS = Object.fromEntries(QUIZ_GAMES.map((g) => [g, {
  byId: new Map(GAMES[g].deals.map((d) => [d.id, d])),
  base: GAMES[g].deals.map((d) => ({ d, answer: answerOf(d, g) })),
}])) as Record<QuizGame, Pool>;

function shuffle<T>(xs: T[], rnd: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** How many deals of each level a run has; a run plays them in this order (easy first, hard last). */
export const LEVEL_MIX: [QuizLevel, number][] = [["easy", 3], ["medium", 4], ["hard", 3]];

/**
 * 10 distinct base deals: 3 easy, 4 medium, 3 hard, played in that order (shuffled within a level, so a run always
 * opens on an easy one); 1–2 of them splits (never easy ones), the rest placed so every seat wins at least twice;
 * suits remapped. `rnd` is injectable for tests.
 */
export function pickQuiz(rnd: () => number = Math.random, game: QuizGame = "holdem"): QuizDealDto[] {
  const pool = POOLS[game].base;
  const splits = shuffle(pool.filter((b) => b.answer === "split" && b.d.level !== "easy"), rnd);
  const nSplit = Math.min(splits.length, rnd() < 0.5 ? 1 : 2);
  const chosenSplits = splits.slice(0, nSplit);
  // per level: the splits drawn for it, topped up with solo deals of the same level
  const solo: Pool["base"] = [];
  const byLevel = new Map<QuizLevel, QuizDealSource[]>();
  for (const [level, count] of LEVEL_MIX) {
    const s = chosenSplits.filter((b) => b.d.level === level);
    const extra = shuffle(pool.filter((b) => b.answer !== "split" && b.d.level === level), rnd).slice(0, count - s.length);
    solo.push(...extra);
    byLevel.set(level, [...s, ...extra].map((b) => b.d));
  }
  const nSolo = solo.length;
  // winner seat per solo deal: each seat twice (when there are ≥ 6), the rest random
  const base = [0, 1, 2].flatMap((s) => (nSolo >= 6 ? [s, s] : [s]));
  const targets = shuffle([...base, ...Array.from({ length: Math.max(0, nSolo - base.length) }, () => Math.floor(rnd() * 3))], rnd).slice(0, nSolo);
  const randomSuits = () => shuffle([...SUITS], rnd).join("");
  const transforms = new Map<string, DealTransform>();
  for (const { d } of chosenSplits) transforms.set(d.id, { perm: shuffle([0, 1, 2], rnd) as DealTransform["perm"], suits: randomSuits() });
  solo.forEach(({ d, answer }, i) => {
    const w = answer as number, k = targets[i];
    // perm[k] = w: the base winner lands at seat k; the two losers fill the other seats in random order
    const rest = shuffle([0, 1, 2].filter((x) => x !== w), rnd);
    const perm = [0, 1, 2].map((seat) => (seat === k ? w : rest.shift()!)) as DealTransform["perm"];
    transforms.set(d.id, { perm, suits: randomSuits() });
  });
  return LEVEL_MIX.flatMap(([level]) => shuffle(byLevel.get(level)!, rnd)).map((d) => toDto(transformDeal(d, transforms.get(d.id)!), game));
}

/**
 * True only for QUIZ_SIZE deals from distinct base deals, every answer right. Each deal is rebuilt from the pool and
 * the transform in its id and graded with the evaluator — the client's word is never taken for an answer.
 */
export function verifyQuiz(answers: { id: string; answer: QuizAnswer }[], game: QuizGame = "holdem"): boolean {
  if (answers.length !== QUIZ_SIZE) return false;
  const parsed = answers.map((a) => ({ p: parseDealId(a.id, game), answer: a.answer }));
  if (parsed.some((x) => !x.p)) return false;
  if (new Set(parsed.map((x) => x.p!.base.id)).size !== QUIZ_SIZE) return false;
  return parsed.every(({ p, answer }) => answerOf(transformDeal(p!.base, p!.t), game) === answer);
}
