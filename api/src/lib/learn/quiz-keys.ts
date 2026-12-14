// api/src/lib/learn/quiz-keys.ts — the ledger key of a quiz's +10 (POST /me/quiz): one per user and game. Hold'em
// keeps the key it had before other games («quiz:<user>»); the rest are «quiz:<game>:<user>».
import { QUIZ_GAMES, type QuizGame } from "./quiz-games";

export const quizKey = (game: QuizGame, userId: string) => (game === "holdem" ? `quiz:${userId}` : `quiz:${game}:${userId}`);

/** The game a QUIZ ledger key of this user belongs to; null for a key that is no quiz of theirs. */
export function gameOfQuizKey(key: string, userId: string): QuizGame | null {
  return QUIZ_GAMES.find((g) => quizKey(g, userId) === key) ?? null;
}
