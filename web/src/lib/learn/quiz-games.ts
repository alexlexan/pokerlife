// web/src/lib/learn/quiz-games.ts — the quiz games the site offers, in hub order, with the page that explains each.
import type { QuizGame } from "@/types/api";

export type { QuizGame };
export const QUIZ_GAMES = ["holdem", "omaha", "short-deck", "razz"] as const satisfies readonly QuizGame[];
export const isQuizGame = (s: unknown): s is QuizGame => (QUIZ_GAMES as readonly unknown[]).includes(s);
/** The rules page each quiz links to (its learn slug). */
export const QUIZ_RULES: Record<QuizGame, string> = {
  holdem: "/learn/hand-rankings",
  omaha: "/learn/omaha",
  "short-deck": "/learn/short-deck",
  razz: "/learn/razz",
};
