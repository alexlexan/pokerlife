// api/src/lib/learn/quiz-games.ts — what each quiz game is: its pool and how a deal is graded. quiz.ts runs any of them.
// Hold'em and short deck: best five of seven (short deck with its own rules, hands.ts); Omaha: exactly two hole cards
// and three board cards (omaha.ts); razz: the lowest five of seven (razz.ts), no board; stud: who acts first by the
// open cards (stud.ts), no board; Omaha hi-lo: the Omaha hi and the eight-or-better low (omaha.ts), two steps.
import {
  bestHand, cardKey, compareHands, displayCategory, explainTie, explainWin, parseCard, rankLabel, readingOrder,
  HOLDEM_RULES, SHORT_DECK_RULES, type DisplayCategory, type Hand, type HandRules, type Suit, type WinReason,
} from "./hands";
import { omahaBest, omahaLow } from "./omaha";
import { compareLow, lowRank, razzBest, type LowHand } from "./razz";
import { compareBringIn, compareUp, upHand, type UpCategory } from "./stud";
import { QUIZ_DEALS, type QuizDealSource } from "./quiz-deals";
import { OMAHA_DEALS } from "./quiz-deals-omaha";
import { SHORT_DECK_DEALS } from "./quiz-deals-short-deck";
import { RAZZ_DEALS } from "./quiz-deals-razz";
import { STUD_DEALS } from "./quiz-deals-stud";
import { OMAHA_HI_LO_DEALS } from "./quiz-deals-omaha-hi-lo";

export type { QuizDealSource };

export const QUIZ_GAMES = ["holdem", "omaha", "short-deck", "razz", "stud", "omaha-hi-lo"] as const;
export type QuizGame = (typeof QUIZ_GAMES)[number];
export type QuizCategory = DisplayCategory | "low";
/**
 * Razz: `low` — the winner against the best losing low, the card that decided it (pos 1 = the top card).
 * Stud: `bringIn` — the lowest door card against the next lowest; `bringInSuit` — equal ranks, the lower suit brings
 * in; `up` — the same open category, the rank that decided it (pos 1 = the first group); a different category is
 * `category`.
 * Omaha hi-lo, the lo step: `low` as in razz, `same` (category "low") for a split low, `noLow` — nobody has a low
 * (why: "board" — fewer than three low ranks on the board, "hand" — no hand has two other low cards), `onlyLow` — one
 * player alone has a low.
 */
export type QuizReason =
  | WinReason
  | { kind: "low"; win: string; lose: string; pos: number }
  | { kind: "bringIn"; win: string; lose: string }
  | { kind: "bringInSuit"; rank: string; win: Suit; lose: Suit }
  | { kind: "up"; category: UpCategory; win: string; lose: string; pos: number }
  | { kind: "noLow"; why: "board" | "hand" }
  | { kind: "onlyLow" };

/** A deal is answered in steps: «pot» (hold'em, Omaha, short deck, razz), «first» (stud), «hi» + «lo» (Omaha hi-lo). */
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
  /** Each player's five (or open cards) for this step, in reading order; null — no hand for it (no low). */
  best: ({ category: QuizCategory; cards: string[] } | null)[];
  reason: QuizReason;
}
export interface Graded { steps: GradedStep[] }
export interface QuizGameDef {
  game: QuizGame;
  /** Base deal id prefix: "d" hold'em, "om" Omaha, "sd" short deck, "rz" razz, "st" stud, "o8" Omaha hi-lo. */
  prefix: string;
  /**
   * What every deal of the pool looks like: the allowed cards per hand (all three hands alike), board cards (0 = no
   * board), lowest rank (short deck: 6).
   */
  shape: { hole: readonly number[]; board: 0 | 5; minRank?: number };
  deals: QuizDealSource[];
  grade(d: QuizDealSource): Graded;
}

function winnersBy<H>(hands: H[], cmp: (a: H, b: H) => number): number[] {
  let best = 0;
  for (let i = 1; i < hands.length; i++) if (cmp(hands[i], hands[best]) > 0) best = i;
  return hands.flatMap((h, i) => (cmp(h, hands[best]) === 0 ? [i] : []));
}

/**
 * Grading of five-card high hands (hold'em, short deck, Omaha): the winner against the best losing hand, or why the
 * tie. `boardCanPlay`: false in Omaha, where the board alone is never a hand, so a tie is always «same».
 */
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
  const best = hands.map((h) => ({ category: displayCategory(h), cards: readingOrder(h).map(cardKey) }));
  return { steps: [{ key: "pot", winners: w, best, reason }] };
}

/** Best five of hole cards + board under `rules` (hold'em, short deck). */
export const holdemHands = (d: QuizDealSource, rules: HandRules = HOLDEM_RULES): Hand[] => {
  const board = d.board.map(parseCard);
  return d.players.map((p) => bestHand([...p.cards.map(parseCard), ...board], rules));
};

const holdemLike = (rules: HandRules) => (d: QuizDealSource) => gradeHands(d, holdemHands(d, rules), rules, true);

function gradeOmaha(d: QuizDealSource): Graded {
  const board = d.board.map(parseCard);
  return gradeHands(d, d.players.map((p) => omahaBest(p.cards.map(parseCard), board)), HOLDEM_RULES, false);
}

function gradeRazz(d: QuizDealSource): Graded {
  const lows: LowHand[] = d.players.map((p) => razzBest(p.cards.map(parseCard)));
  const w = winnersBy(lows, compareLow);
  let reason: QuizReason;
  if (w.length > 1) reason = { kind: "same", category: "low", shared: w.length };
  else {
    const win = lows[w[0]];
    const runnerUp = lows.filter((_, i) => i !== w[0]).reduce((a, b) => (compareLow(b, a) > 0 ? b : a));
    const i = win.ranks.findIndex((r, k) => r !== runnerUp.ranks[k]);
    reason = { kind: "low", win: rankLabel(win.ranks[i]), lose: rankLabel(runnerUp.ranks[i]), pos: i + 1 };
  }
  return { steps: [{ key: "pot", winners: w, best: lows.map((l) => ({ category: "low", cards: l.cards.map(cardKey) })), reason }] };
}

/**
 * Stud, who acts first: on third street (one open card each) the lowest door card brings in; later the best open
 * hand. The pool never has equal open hands (no splits in stud), so a tie throws.
 */
function gradeStud(d: QuizDealSource): Graded {
  const up = d.players.map((p) => p.cards.map(parseCard));
  if (up[0].length === 1) {
    const doors = up.map((cs) => cs[0]);
    const order = [0, 1, 2].sort((a, b) => compareBringIn(doors[b], doors[a]));
    const [w, r] = [doors[order[0]], doors[order[1]]];
    const reason: QuizReason = w.rank === r.rank
      ? { kind: "bringInSuit", rank: rankLabel(w.rank), win: w.suit, lose: r.suit }
      : { kind: "bringIn", win: rankLabel(w.rank), lose: rankLabel(r.rank) };
    const best = doors.map((c) => ({ category: "high_card" as const, cards: [cardKey(c)] }));
    return { steps: [{ key: "first", winners: [order[0]], best, reason }] };
  }
  const hands = up.map(upHand);
  const w = winnersBy(hands, compareUp);
  if (w.length !== 1) throw new Error(`stud ${d.id}: equal open hands`);
  const win = hands[w[0]];
  const runnerUp = hands.filter((_, i) => i !== w[0]).reduce((a, b) => (compareUp(b, a) > 0 ? b : a));
  const i = win.groups.findIndex((g, k) => g !== runnerUp.groups[k]);
  const reason: QuizReason = win.category !== runnerUp.category
    ? { kind: "category", win: win.category, lose: runnerUp.category }
    : { kind: "up", category: win.category, win: rankLabel(win.groups[i]), lose: rankLabel(runnerUp.groups[i]), pos: i + 1 };
  const best = hands.map((h) => ({ category: h.category, cards: h.cards.map(cardKey) }));
  return { steps: [{ key: "first", winners: w, best, reason }] };
}

/** Omaha hi-lo, the lo: the best eight-or-better low of two hole and three board cards takes it; none — no low. */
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
  const others = lows.filter((l, i): l is LowHand => !!l && i !== w[0]);
  if (!others.length) return { key: "lo", winners: w, best, reason: { kind: "onlyLow" } };
  const runnerUp = others.reduce((a, b) => (compareLow(b, a) > 0 ? b : a));
  const i = win.ranks.findIndex((r, k) => r !== runnerUp.ranks[k]);
  return { key: "lo", winners: w, best, reason: { kind: "low", win: rankLabel(win.ranks[i]), lose: rankLabel(runnerUp.ranks[i]), pos: i + 1 } };
}

/** Omaha hi-lo: the hi as in Omaha, then the lo. */
function gradeOmahaHiLo(d: QuizDealSource): Graded {
  const hi = gradeOmaha(d).steps[0];
  return { steps: [{ ...hi, key: "hi" }, lowStep(d)] };
}

export const GAMES: Record<QuizGame, QuizGameDef> = {
  holdem: { game: "holdem", prefix: "d", shape: { hole: [2], board: 5 }, deals: QUIZ_DEALS, grade: holdemLike(HOLDEM_RULES) },
  omaha: { game: "omaha", prefix: "om", shape: { hole: [4], board: 5 }, deals: OMAHA_DEALS, grade: gradeOmaha },
  "short-deck": { game: "short-deck", prefix: "sd", shape: { hole: [2], board: 5, minRank: 6 }, deals: SHORT_DECK_DEALS, grade: holdemLike(SHORT_DECK_RULES) },
  razz: { game: "razz", prefix: "rz", shape: { hole: [7], board: 0 }, deals: RAZZ_DEALS, grade: gradeRazz },
  stud: { game: "stud", prefix: "st", shape: { hole: [1, 2, 3, 4], board: 0 }, deals: STUD_DEALS, grade: gradeStud },
  "omaha-hi-lo": { game: "omaha-hi-lo", prefix: "o8", shape: { hole: [4], board: 5 }, deals: OMAHA_HI_LO_DEALS, grade: gradeOmahaHiLo },
};
