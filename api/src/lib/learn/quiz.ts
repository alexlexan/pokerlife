// api/src/lib/learn/quiz.ts — the quiz engine: 10 deals per run, answers and reasons, verification of a 10/10. It runs
// any game of quiz-games.ts (hold'em, Omaha, short deck, razz, stud, Omaha hi-lo); every `game` parameter defaults
// to hold'em. A deal's answer is one value per step (quiz-games.ts: «pot», stud «first», Omaha hi-lo «hi» + «lo»).
//
// Every request transforms its base deals (quiz-deals.ts): the three hands move between the seats and the suits are
// remapped (s→h…). Neither changes which hand wins, except in stud, where on equal door cards the suit decides who
// brings in; the answer is always recomputed with the evaluator. The transform is
// written into the deal id («d07-201-hsdc» = base deal, which base hand sits at seats 0/1/2, the images of s/h/d/c),
// so POST /me/quiz needs no session or signature: it rebuilds each deal from the pool and the id and grades the
// answers itself. A signature would add nothing, because GET already sends the answers for the instant reveal.
// Only ids in the issued form are accepted (a bare «d07» is not). A run never repeats a base deal: pickQuiz draws ten
// distinct ones and verifyQuiz rejects a set that names one base deal twice, under any transform.
import type { Hand } from "./hands";
import type { QuizDealSource, QuizLevel } from "./quiz-deals";
import {
  GAMES, QUIZ_GAMES, holdemHands, type GradedStep, type QuizCategory, type QuizGame, type QuizReason, type QuizStepKey,
} from "./quiz-games";

export const QUIZ_SIZE = 10;
/** The answer to one step of a deal: a player, a split, or «none» (no low in Omaha hi-lo). */
export type QuizStepAnswer = 0 | 1 | 2 | "split" | "none";
/** Kept for the single-answer callers (the old games, pickQuiz): the first step's answer. */
export type QuizAnswer = 0 | 1 | 2 | "split";

/** Hold'em: each player's best five of seven. */
export const evaluate = (d: QuizDealSource): Hand[] => holdemHands(d);

export const stepAnswer = (winners: number[]): QuizStepAnswer =>
  winners.length === 0 ? "none" : winners.length > 1 ? "split" : (winners[0] as 0 | 1 | 2);

/** The right answer to each step of the deal, in step order. */
export const answersOf = (d: QuizDealSource, game: QuizGame = "holdem"): QuizStepAnswer[] =>
  GAMES[game].grade(d).steps.map((s) => stepAnswer(s.winners));

/** The first step's answer (the only one in every game but Omaha hi-lo, whose first step is the hi). */
export function answerOf(d: QuizDealSource, game: QuizGame = "holdem"): QuizAnswer {
  return answersOf(d, game)[0] as QuizAnswer;
}

/** Why the (first step's) pot went where it did: the winner against the best losing hand, or why the tie. */
export function reasonOf(d: QuizDealSource, game: QuizGame = "holdem"): QuizReason {
  return GAMES[game].grade(d).steps[0].reason;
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

export interface QuizStepDto {
  key: QuizStepKey;
  answer: QuizStepAnswer;
  winners: number[];
  best: GradedStep["best"];
  reason: QuizReason;
}
/** `steps` is the whole answer; `players[].best`, `answer`, `winners` and `reason` repeat the first step. */
export interface QuizDealDto {
  id: string;
  board: string[];
  players: { name: { ru: string; en: string }; seat: number; marker: "D" | "SB" | "BB" | null; cards: string[]; best: { category: QuizCategory; cards: string[] } }[];
  answer: QuizAnswer;
  winners: number[];
  reason: QuizReason;
  steps: QuizStepDto[];
}

export function toDto(d: QuizDealSource, game: QuizGame = "holdem"): QuizDealDto {
  const { steps } = GAMES[game].grade(d);
  const first = steps[0];
  return {
    id: d.id,
    board: [...d.board],
    // the first step always has every player's hand (only a «lo» step has none)
    players: d.players.map((p, i) => ({ name: p.name, seat: p.seat, marker: p.marker ?? null, cards: [...p.cards], best: first.best[i]! })),
    answer: stepAnswer(first.winners) as QuizAnswer,
    winners: first.winners,
    reason: first.reason,
    steps: steps.map((s) => ({ key: s.key, answer: stepAnswer(s.winners), winners: s.winners, best: s.best, reason: s.reason })),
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

/** A base deal drawn for a run: the suit remap it will get and the (first step's) answer under it, seats unmoved. */
interface Drawn { d: QuizDealSource; suits: string; answer: QuizAnswer }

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
 * opens on an easy one); 1–2 of them splits (never easy ones; none when the pool has none, as in stud), the rest
 * placed so every seat wins at least twice; suits remapped (each deal's suits are drawn before its answer is taken).
 * An empty pool gives an empty run. `rnd` is injectable for tests.
 */
export function pickQuiz(rnd: () => number = Math.random, game: QuizGame = "holdem"): QuizDealDto[] {
  const randomSuits = () => shuffle([...SUITS], rnd).join("");
  // per base deal: its suits first, then its answer under them (stud: a remap changes who brings in on equal ranks)
  const pool: Drawn[] = POOLS[game].base.map(({ d }) => {
    const suits = randomSuits();
    return { d, suits, answer: answerOf(transformDeal(d, { perm: [0, 1, 2], suits }), game) };
  });
  const splits = shuffle(pool.filter((b) => b.answer === "split" && b.d.level !== "easy"), rnd);
  const nSplit = Math.min(splits.length, rnd() < 0.5 ? 1 : 2);
  const chosenSplits = splits.slice(0, nSplit);
  // per level: the splits drawn for it, topped up with solo deals of the same level
  const solo: Drawn[] = [];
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
  const transforms = new Map<string, DealTransform>();
  for (const { d, suits } of chosenSplits) transforms.set(d.id, { perm: shuffle([0, 1, 2], rnd) as DealTransform["perm"], suits });
  solo.forEach(({ d, suits, answer }, i) => {
    const w = answer as number, k = targets[i];
    // perm[k] = w: the winner under these suits lands at seat k; the two losers fill the other seats in random order
    const rest = shuffle([0, 1, 2].filter((x) => x !== w), rnd);
    const perm = [0, 1, 2].map((seat) => (seat === k ? w : rest.shift()!)) as DealTransform["perm"];
    transforms.set(d.id, { perm, suits });
  });
  return LEVEL_MIX.flatMap(([level]) => shuffle(byLevel.get(level)!, rnd)).map((d) => toDto(transformDeal(d, transforms.get(d.id)!), game));
}

/**
 * True only for QUIZ_SIZE deals from distinct base deals, every answer right: a deal's answer is one value per step
 * (an array), or a single value for a one-step deal. Each deal is rebuilt from the pool and
 * the transform in its id and graded with the evaluator — the client's word is never taken for an answer.
 */
export function verifyQuiz(answers: { id: string; answer: QuizStepAnswer | QuizStepAnswer[] }[], game: QuizGame = "holdem"): boolean {
  if (answers.length !== QUIZ_SIZE) return false;
  const parsed = answers.map((a) => ({ p: parseDealId(a.id, game), answer: a.answer }));
  if (parsed.some((x) => !x.p)) return false;
  if (new Set(parsed.map((x) => x.p!.base.id)).size !== QUIZ_SIZE) return false;
  return parsed.every(({ p, answer }) => {
    const want = answersOf(transformDeal(p!.base, p!.t), game);
    const got = Array.isArray(answer) ? answer : [answer];
    return got.length === want.length && got.every((a, i) => a === want[i]);
  });
}
