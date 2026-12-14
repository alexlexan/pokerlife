// api/src/contracts/learn.ts — GET /learn/quiz (routes/learn.ts), POST /me/quiz (routes/me.ts). One quiz per game
// (lib/learn/quiz-games.ts): hold'em, Omaha, short deck, razz, seven-card stud, Omaha hi-lo. A deal is answered in
// steps (quizStepSchema): one «pot»/«first» step, or «hi» + «lo» in Omaha hi-lo; POST /me/quiz takes an answer per step.
// Deal ids carry the per-request transform («d07-201-hsdc», lib/learn/quiz.ts); POST /me/quiz rebuilds and grades them.
import { z } from "zod";

/** A high hand's category (hold'em, Omaha, short deck). */
const category = z.enum(["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush", "royal_flush"]);
/** A player's best hand: a high-hand category, or "low" — a razz hand (the five lowest cards), which has none. */
const bestCategory = z.union([category, z.literal("low")]);
export const quizGameSchema = z.enum(["holdem", "omaha", "short-deck", "razz", "stud", "omaha-hi-lo"]);
const upCategory = z.enum(["high_card", "pair", "two_pair", "trips", "quads"]);
const suit = z.enum(["s", "h", "d", "c"]);
const part = z.enum(["pair", "top_pair", "second_pair", "trips", "fh_trips", "fh_pair", "quads", "top", "card", "kicker"]);
/** Why the pot went where it did (lib/learn/hands.ts explainWin/explainTie); the web words it through messages. */
export const quizReasonSchema = z.union([
  z.object({ kind: z.literal("category"), win: category, lose: category }),
  /** shared: how many players hold the winner's category (2 → «у обоих», 3 → «у всех троих»). */
  z.object({ kind: z.literal("rank"), category, part, win: z.string(), lose: z.string(), pos: z.int(), shared: z.int() }),
  z.object({ kind: z.literal("board"), category }),
  /** shared: how many players split the pot with equal fives. */
  z.object({ kind: z.literal("same"), category: bestCategory, shared: z.int() }),
  /** Razz: the winner's low against the best losing low; pos = which card from the top decided (1 = the top). */
  z.object({ kind: z.literal("low"), win: z.string(), lose: z.string(), pos: z.int() }),
  /** Stud: the bring-in — the lowest door card (win) against the next lowest (lose). */
  z.object({ kind: z.literal("bringIn"), win: z.string(), lose: z.string() }),
  /** Stud: equal lowest door ranks — the suit decides (clubs < diamonds < hearts < spades). */
  z.object({ kind: z.literal("bringInSuit"), rank: z.string(), win: suit, lose: suit }),
  /** Stud: the best open hand by category, then by the card at pos. */
  z.object({ kind: z.literal("up"), category: upCategory, win: z.string(), lose: z.string(), pos: z.int() }),
  /** Omaha hi-lo: nobody has a low — the board has under three low cards, or no hand makes one. */
  z.object({ kind: z.literal("noLow"), why: z.enum(["board", "hand"]) }),
  /** Omaha hi-lo: only one player has a low. */
  z.object({ kind: z.literal("onlyLow") }),
]);
export const quizAnswerSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal("split")]);
/** One step's answer: a player, a split, or «none» (no low in Omaha hi-lo). */
export const quizStepAnswerSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal("split"), z.literal("none")]);
/** POST /me/quiz: one answer (a one-step deal, as before) or one per step. */
export const quizRunAnswerSchema = z.union([quizAnswerSchema, z.array(quizStepAnswerSchema).min(1).max(2)]);
const best = z.object({ category: bestCategory, cards: z.array(z.string()) });
/** A step of a deal's answer (lib/learn/quiz-games.ts): «pot», «first» (stud), «hi» / «lo» (Omaha hi-lo). best: null — no hand for the step. */
export const quizStepSchema = z.object({
  key: z.enum(["pot", "first", "hi", "lo"]),
  answer: quizStepAnswerSchema,
  winners: z.array(z.int()),
  best: z.array(best.nullable()),
  reason: quizReasonSchema,
});
export const quizDealSchema = z.object({
  id: z.string(),
  board: z.array(z.string()),
  players: z.array(z.object({
    name: z.object({ ru: z.string(), en: z.string() }),
    seat: z.int(),
    marker: z.enum(["D", "SB", "BB"]).nullable(),
    cards: z.array(z.string()),
    best,
  })),
  answer: quizAnswerSchema,
  /** Indexes of the players who take (a share of) the pot. */
  winners: z.array(z.int()),
  reason: quizReasonSchema,
  /** The whole answer, step by step; answer/winners/reason and players[].best repeat the first step. */
  steps: z.array(quizStepSchema),
});
export const quizSchema = z.object({ game: quizGameSchema, deals: z.array(quizDealSchema) });
/** The games the user has passed 10/10. */
export const myQuizzesSchema = z.object({ passed: z.array(quizGameSchema) });
export const quizResultSchema = z.object({ perfect: z.boolean(), awarded: z.boolean(), points: z.int() });
