// web/src/lib/learn/quiz-state.ts — «Кто выиграл?» flow: question → reveal → … → done.
export type Answer = 0 | 1 | 2 | "split";
export interface QuizState {
  deals: { id: string; answer: Answer }[];
  index: number;
  phase: "question" | "reveal" | "done";
  picked: Answer | null;
  results: boolean[];
  answers: { id: string; answer: Answer | null }[];
}
export type QuizAction = { type: "answer"; answer: Answer } | { type: "timeout" } | { type: "next" };

export const initQuiz = (deals: QuizState["deals"]): QuizState =>
  ({ deals, index: 0, phase: "question", picked: null, results: [], answers: [] });

export function quizReducer(s: QuizState, a: QuizAction): QuizState {
  if (a.type === "answer" || a.type === "timeout") {
    if (s.phase !== "question") return s;
    const deal = s.deals[s.index];
    const picked = a.type === "answer" ? a.answer : null;
    return { ...s, phase: "reveal", picked, results: [...s.results, picked === deal.answer], answers: [...s.answers, { id: deal.id, answer: picked }] };
  }
  if (s.phase !== "reveal") return s;
  return s.index + 1 >= s.deals.length
    ? { ...s, phase: "done" }
    : { ...s, index: s.index + 1, phase: "question", picked: null };
}

/**
 * Seats that take (a share of) the pot. A split can be two-way: the tied players are those whose best five have the
 * same category and the same ranks (that is exactly an equal hand); the third player, if different, lost.
 */
export function winnersOf(deal: { answer: Answer; players: { best: { category: string; cards: string[] } }[] }): number[] {
  if (deal.answer !== "split") return [deal.answer];
  const key = (i: number) => {
    const b = deal.players[i].best;
    return `${b.category}:${b.cards.map((c) => c[0]).sort().join("")}`;
  };
  const keys = deal.players.map((_, i) => key(i));
  for (let i = 0; i < keys.length; i++) {
    const same = keys.flatMap((k, j) => (k === keys[i] ? [j] : []));
    if (same.length > 1) return same;
  }
  return [];
}
