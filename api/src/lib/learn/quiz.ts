// api/src/lib/learn/quiz.ts — «Кто выиграл?»: 10 random deals, answers, verification of a 10/10.
import { bestHand, cardKey, compareHands, parseCard, type Category } from "./hands";
import { QUIZ_DEALS, type QuizDealSource } from "./quiz-deals";

export const QUIZ_SIZE = 10;
export type QuizAnswer = 0 | 1 | 2 | "split";

export function evaluate(d: QuizDealSource) {
  const board = d.board.map(parseCard);
  return d.players.map((p) => bestHand([...p.cards.map(parseCard), ...board]));
}

export function answerOf(d: QuizDealSource): QuizAnswer {
  const hands = evaluate(d);
  let best = 0;
  for (let i = 1; i < hands.length; i++) if (compareHands(hands[i], hands[best]) > 0) best = i;
  const ties = hands.filter((h) => compareHands(h, hands[best]) === 0).length;
  return ties > 1 ? "split" : (best as 0 | 1 | 2);
}

export interface QuizDealDto {
  id: string;
  board: string[];
  players: { name: { ru: string; en: string }; seat: number; marker: "D" | "SB" | "BB" | null; cards: string[]; best: { category: Category; cards: string[] } }[];
  answer: QuizAnswer;
}

export function toDto(d: QuizDealSource): QuizDealDto {
  const hands = evaluate(d);
  return {
    id: d.id,
    board: [...d.board],
    players: d.players.map((p, i) => ({
      name: p.name, seat: p.seat, marker: p.marker ?? null, cards: [...p.cards],
      best: { category: hands[i].category, cards: hands[i].cards.map(cardKey) },
    })),
    answer: answerOf(d),
  };
}

/** Fisher–Yates over the pool; `rnd` is injectable for tests. */
export function pickQuiz(rnd: () => number = Math.random): QuizDealDto[] {
  const a = [...QUIZ_DEALS];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, QUIZ_SIZE).map(toDto);
}

const BY_ID = new Map(QUIZ_DEALS.map((d) => [d.id, d]));
/** True only for QUIZ_SIZE distinct pool deals, every answer correct. */
export function verifyQuiz(answers: { id: string; answer: QuizAnswer }[]): boolean {
  if (answers.length !== QUIZ_SIZE || new Set(answers.map((a) => a.id)).size !== QUIZ_SIZE) return false;
  return answers.every((a) => {
    const d = BY_ID.get(a.id);
    return !!d && answerOf(d) === a.answer;
  });
}
