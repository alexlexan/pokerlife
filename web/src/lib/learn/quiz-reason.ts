// web/src/lib/learn/quiz-reason.ts — words the API's structured reason (contracts QuizDeal.reason) through
// learn.quiz.reason.* messages: «Пара у обоих — решает кикер: A против J.» / «Пара у всех троих — …»; razz:
// «Ниже рука с семёркой во главе: 7 против 8.»
import type { QuizReason } from "./quiz-state";

type T = (key: string, values?: Record<string, string | number>) => string;

/** `t` is the `learn` translator (it needs both `hand.*` and `quiz.reason.*`). */
export function reasonText(t: T, r: QuizReason, locale: string): string {
  const hand = (c: string) => t(`hand.${c}`);
  const lower = (c: string) => hand(c).toLocaleLowerCase(locale);
  switch (r.kind) {
    case "category":
      return t("quiz.reason.category", { win: r.win, winLabel: hand(r.win), lose: r.lose, loseLabel: lower(r.lose) });
    case "rank":
      return t("quiz.reason.rank", { hand: hand(r.category), category: r.category, shared: r.shared, part: r.part, win: r.win, lose: r.lose, pos: r.pos });
    case "board":
      return t("quiz.reason.board");
    case "same":
      return r.category === "low" ? t("quiz.reason.sameLow", { shared: r.shared }) : t("quiz.reason.same", { hand: lower(r.category), shared: r.shared });
    // razz: the lower hand, decided by its top card (pos 1) or a card further down
    case "low":
      return t("quiz.reason.low", { win: r.win, lose: r.lose, pos: r.pos });
  }
}
