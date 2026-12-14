// api/src/contracts/learn.ts — GET /learn/quiz (routes/learn.ts), POST /me/quiz (routes/me.ts). One quiz per game
// (lib/learn/quiz-games.ts): hold'em, Omaha, short deck, razz.
// Deal ids carry the per-request transform («d07-201-hsdc», lib/learn/quiz.ts); POST /me/quiz rebuilds and grades them.
import { z } from "zod";

/** A high hand's category (hold'em, Omaha, short deck). */
const category = z.enum(["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush", "royal_flush"]);
/** A player's best hand: a high-hand category, or "low" — a razz hand (the five lowest cards), which has none. */
const bestCategory = z.union([category, z.literal("low")]);
export const quizGameSchema = z.enum(["holdem", "omaha", "short-deck", "razz"]);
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
]);
export const quizAnswerSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal("split")]);
/** One step's answer: a player, a split, or «none» (no low in Omaha hi-lo). */
export const quizStepAnswerSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal("split"), z.literal("none")]);
const best = z.object({ category: bestCategory, cards: z.array(z.string()) });
/** A step of a deal's answer (lib/learn/quiz-games.ts): «pot» in every game so far. best: null — no hand for the step. */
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
