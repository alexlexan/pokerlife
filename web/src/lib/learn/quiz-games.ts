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
/** Pages the quiz intro suggests reading first (learn slugs; labels in learn.quiz.links). */
export const QUIZ_LINKS: Record<QuizGame, string[]> = {
  holdem: ["hand-rankings", "texas-holdem"],
  omaha: ["omaha", "hand-rankings"],
  "short-deck": ["short-deck", "hand-rankings"],
  razz: ["razz", "seven-card-stud"],
};
/** The quiz hub; each game's quiz is `/learn/quiz/<game>`. */
export const QUIZ_HUB = "/learn/quiz";
export const quizPath = (game: QuizGame) => `${QUIZ_HUB}/${game}`;
/** Where a learn page's quiz banner leads: its game's quiz (content `href`), else the hub. */
export const quizBannerHref = (href?: string) => href ?? QUIZ_HUB;
/** A hub card's mark: the game passed 10/10 (`passed` from GET /me/quizzes; undefined for a guest), else the bonus. */
export const quizMark = (game: QuizGame, o: { loading: boolean; passed?: readonly QuizGame[] }): "passed" | "bonus" | "none" =>
  o.loading ? "none" : o.passed?.includes(game) ? "passed" : "bonus";
