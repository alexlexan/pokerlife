// web/src/lib/learn/quiz-games.ts — the quiz games the site offers, in hub order, with the page that explains each.
import type { QuizDeal, QuizGame } from "@/types/api";

export type { QuizGame };
export const QUIZ_GAMES = ["holdem", "omaha", "short-deck", "razz", "stud", "omaha-hi-lo"] as const satisfies readonly QuizGame[];
export const isQuizGame = (s: unknown): s is QuizGame => (QUIZ_GAMES as readonly unknown[]).includes(s);
/** The rules page each quiz links to (its learn slug). */
export const QUIZ_RULES: Record<QuizGame, string> = {
  holdem: "/learn/hand-rankings",
  omaha: "/learn/omaha",
  "short-deck": "/learn/short-deck",
  razz: "/learn/razz",
  stud: "/learn/seven-card-stud",
  "omaha-hi-lo": "/learn/omaha-hi-lo",
};
/** Pages the quiz intro suggests reading first (learn slugs; labels in learn.quiz.links). */
export const QUIZ_LINKS: Record<QuizGame, string[]> = {
  holdem: ["hand-rankings", "texas-holdem"],
  omaha: ["omaha", "hand-rankings"],
  "short-deck": ["short-deck", "hand-rankings"],
  razz: ["razz", "seven-card-stud"],
  stud: ["seven-card-stud", "razz"],
  "omaha-hi-lo": ["omaha-hi-lo", "omaha"],
};
/** A deal is answered in steps: «pot» (hold'em, Omaha, short deck, razz), «first» (stud), «hi» + «lo» (Omaha hi-lo). */
export type QuizStepKey = QuizDeal["steps"][number]["key"];
/** What a step lets the player answer beyond a player (a copy of the API's STEP_OPTIONS): pot and hi — a split; lo —
 * a split or «no low»; first — neither. */
export const STEP_OPTIONS: Record<QuizStepKey, { split: boolean; none: boolean }> = {
  pot: { split: true, none: false },
  first: { split: false, none: false },
  hi: { split: true, none: false },
  lo: { split: true, none: true },
};
/** The quiz hub; each game's quiz is `/learn/quiz/<game>`. */
export const QUIZ_HUB = "/learn/quiz";
export const quizPath = (game: QuizGame) => `${QUIZ_HUB}/${game}`;
/** Where a learn page's quiz banner leads: its game's quiz (content `href`), else the hub. */
export const quizBannerHref = (href?: string) => href ?? QUIZ_HUB;
/** A hub card's mark: the game passed 10/10 (`passed` from GET /me/quizzes; undefined for a guest), else the bonus. */
export const quizMark = (game: QuizGame, o: { loading: boolean; passed?: readonly QuizGame[] }): "passed" | "bonus" | "none" =>
  o.loading ? "none" : o.passed?.includes(game) ? "passed" : "bonus";
