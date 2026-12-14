// web/src/lib/learn/quiz-result.ts — how a deal's outcome is worded on the answer screen and in «Где ошиблись», by
// its steps (contracts QuizDeal.steps): one step «pot» — «Верно — банк забирает Борис»; stud's «first» — «Верно —
// первым ходит Борис»; Omaha hi-lo's «hi» + «lo» — «Верно: хай — Борис, лоу — Вика», «Мимо: хай верно, лоу — Анна»
// (the missed halves name the right answer).
import type { QuizDeal } from "@/types/api";
import { lowLabel, studLabel } from "./quiz-cards";
import type { Answer, StepAnswer } from "./quiz-state";

/** The `learn` translator (it needs `hand.*` and `quiz.*`). */
type T = (key: string, values?: Record<string, string | number>) => string;
type Locale = "ru" | "en";

const nameOf = (deal: QuizDeal, a: StepAnswer, locale: string) => (typeof a === "number" ? deal.players[a].name[locale as Locale] : "");

/** A hi-lo half with its answer: «хай — Борис», «лоу — делят», «лоу нет». */
export const half = (t: T, deal: QuizDeal, key: string, a: StepAnswer, locale: string) =>
  t("quiz.half", { half: key, kind: typeof a === "number" ? "player" : a, name: nameOf(deal, a, locale) });

/** Steps answered in turn: «хай — Борис, лоу нет». */
const halves = (t: T, deal: QuizDeal, answers: Answer, locale: string) =>
  deal.steps.map((s, i) => half(t, deal, s.key, answers[i], locale)).join(", ");

const multi = (deal: QuizDeal) => deal.steps.length > 1;

/** The result line over «Дальше»: right or not, and the right answer. `picked` — one answer per step. */
export function resultHead(t: T, deal: QuizDeal, picked: Answer, locale: string): string {
  const ok = deal.steps.map((s, i) => picked[i] === s.answer);
  const [step] = deal.steps;
  if (multi(deal)) {
    const right = ok.every(Boolean) ? "all" : ok[0] ? "hi" : ok[1] ? "lo" : "none";
    const [hi, lo] = deal.steps.map((s) => half(t, deal, s.key, s.answer, locale));
    return t("quiz.hiLo", { right, hi, lo });
  }
  const name = nameOf(deal, step.answer, locale);
  if (step.key === "first") return t(ok[0] ? "quiz.correctFirst" : "quiz.wrongFirst", { name });
  if (step.answer === "split") return t(ok[0] ? "quiz.correctSplit" : "quiz.wrongSplit");
  return t(ok[0] ? "quiz.correct" : "quiz.wrong", { name });
}

/** «Где ошиблись»: what really happened — «банк забирает Вика», «первым ходит Анна», «хай — Борис, лоу нет». */
export function outcomeLine(t: T, deal: QuizDeal, locale: string): string {
  if (multi(deal)) return halves(t, deal, deal.steps.map((s) => s.answer), locale);
  const [step] = deal.steps;
  const name = nameOf(deal, step.answer, locale);
  if (step.key === "first") return t("quiz.missFirst", { name });
  return step.answer === "split" ? t("quiz.missSplit") : t("quiz.missWinner", { name });
}

/** «Где ошиблись»: the player's own answer — «Ваш ответ: Анна», «Ваш ответ: хай — Борис, лоу — делят». */
export function pickLine(t: T, deal: QuizDeal, picked: Answer, locale: string): string {
  if (multi(deal)) return t("quiz.yourPickSteps", { pick: halves(t, deal, picked, locale) });
  const a = picked[0];
  return typeof a === "number" ? t("quiz.yourPick", { name: nameOf(deal, a, locale) }) : t("quiz.yourPickSplit");
}

/**
 * A player's hand in a step, lower-case: «флеш», «лоу 7-5-3-2-A», «лоу нет»; stud — the open hand («пара девяток»),
 * nothing on third street (one door card; the winner's tag says «платит бринг-ин»).
 */
export function stepHandLine(t: T, deal: QuizDeal, step: number, i: number, locale: string): string {
  const s = deal.steps[step];
  if (s.key === "first") return deal.players[i].cards.length === 1 ? "" : (studLabel(t, deal, i) ?? "");
  const best = s.best[i];
  if (!best) return t("quiz.noLowLine");
  const hand = t(`hand.${best.category}`).toLocaleLowerCase(locale);
  return best.category === "low" ? `${hand} ${lowLabel(best.cards)}` : hand;
}
