// web/src/lib/learn/quiz-reason.ts — words the API's structured reason (contracts QuizDeal.steps[].reason) through
// learn.quiz.reason.* messages: «Пара у обоих — решает кикер: A против J.» / «Пара у всех троих — …»; razz:
// «Ниже рука с семёркой во главе: 7 против 8.»; stud: «Младшая карта — двойка: 2 против 5.»; Omaha hi-lo, the lo:
// «Ниже лоу с семёркой во главе: 7 против 8.», «Лоу нет: …».
import type { QuizStepKey } from "./quiz-games";
import type { QuizReason } from "./quiz-state";

type T = (key: string, values?: Record<string, string | number>) => string;

const SUIT = { c: "♣", d: "♦", h: "♥", s: "♠" } as const;

/**
 * `t` is the `learn` translator (it needs both `hand.*` and `quiz.reason.*`). `step` — the deal's step the reason
 * belongs to: stud's open hands (`first`) and the hi-lo low (`lo`) word some reasons their own way.
 */
export function reasonText(t: T, r: QuizReason, locale: string, step: QuizStepKey = "pot"): string {
  const hand = (c: string) => t(`hand.${c}`);
  const lower = (c: string) => hand(c).toLocaleLowerCase(locale);
  const lo = step === "lo";
  switch (r.kind) {
    case "category":
      // stud: open hands, «Пара сильнее старшей карты.»
      return t(step === "first" ? "quiz.reason.categoryUp" : "quiz.reason.category", { win: r.win, winLabel: hand(r.win), lose: r.lose, loseLabel: lower(r.lose) });
    case "rank":
      return t("quiz.reason.rank", { hand: hand(r.category), category: r.category, shared: r.shared, part: r.part, win: r.win, lose: r.lose, pos: r.pos });
    case "board":
      return t("quiz.reason.board");
    case "same":
      if (r.category === "low") return t(lo ? "quiz.reason.sameLowHalf" : "quiz.reason.sameLow", { shared: r.shared });
      return t("quiz.reason.same", { hand: lower(r.category), shared: r.shared });
    // razz (the pot) and the hi-lo low (its half): the lower hand, decided by its top card (pos 1) or one further down
    case "low":
      return t(lo ? "quiz.reason.lowHalf" : "quiz.reason.low", { win: r.win, lose: r.lose, pos: r.pos });
    // stud, third street: the lowest door card brings in; equal ranks — the lower suit
    case "bringIn":
      return t("quiz.reason.bringIn", { win: r.win, lose: r.lose });
    case "bringInSuit":
      return t("quiz.reason.bringInSuit", { rank: r.rank, win: SUIT[r.win], lose: SUIT[r.lose] });
    // stud, later streets: the same open category, decided by a rank (pos 1 — the made ranks, then kickers)
    case "up":
      return t("quiz.reason.up", { category: r.category, win: r.win, lose: r.lose, pos: r.pos });
    case "noLow":
      return t("quiz.reason.noLow", { why: r.why });
    case "onlyLow":
      return t("quiz.reason.onlyLow");
  }
}
