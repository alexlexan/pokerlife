// api/src/lib/learn/quiz-games.ts — what each quiz game is: its pool and how a deal is graded. quiz.ts runs any of them.
// Hold'em and short deck: best five of seven (short deck with its own rules, hands.ts); Omaha: exactly two hole cards
// and three board cards (omaha.ts); razz: the lowest five of seven (razz.ts), no board.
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

export type { QuizDealSource };

export const QUIZ_GAMES = ["holdem", "omaha", "short-deck", "razz"] as const;
export type QuizGame = (typeof QUIZ_GAMES)[number];
export type QuizCategory = DisplayCategory | "low";
/** Razz: the winner against the best losing low, the card that decided it (pos 1 = the top card). */
export type QuizReason = WinReason | { kind: "low"; win: string; lose: string; pos: number };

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
  /** Base deal id prefix: "d" hold'em, "om" Omaha, "sd" short deck, "rz" razz. */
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

export const GAMES: Record<QuizGame, QuizGameDef> = {
  holdem: { game: "holdem", prefix: "d", shape: { hole: [2], board: 5 }, deals: QUIZ_DEALS, grade: holdemLike(HOLDEM_RULES) },
  omaha: { game: "omaha", prefix: "om", shape: { hole: [4], board: 5 }, deals: OMAHA_DEALS, grade: gradeOmaha },
  "short-deck": { game: "short-deck", prefix: "sd", shape: { hole: [2], board: 5, minRank: 6 }, deals: SHORT_DECK_DEALS, grade: holdemLike(SHORT_DECK_RULES) },
  razz: { game: "razz", prefix: "rz", shape: { hole: [7], board: 0 }, deals: RAZZ_DEALS, grade: gradeRazz },
};
