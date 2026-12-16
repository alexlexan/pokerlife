import { describe, it, expect } from "vitest";
import { createTranslator } from "next-intl";
import type { QuizDeal } from "@/types/api";
import ru from "../../../messages/ru.json";
import en from "../../../messages/en.json";
import { outcomeLine, pickLine, resultHead, stepHandLine } from "./quiz-result";
import type { StepAnswer } from "./quiz-state";

const tr = (locale: "ru" | "en") => {
  const t = createTranslator({ locale, messages: locale === "ru" ? ru : en, namespace: "learn" });
  return (key: string, values?: Record<string, string | number>) => (t as unknown as (k: string, v?: object) => string)(key, values);
};
const NAMES = [{ ru: "Анна", en: "Anna" }, { ru: "Борис", en: "Boris" }, { ru: "Вика", en: "Vika" }];
type Step = QuizDeal["steps"][number];
type Best = QuizDeal["players"][number]["best"];

const deal = (steps: Step[], cards: string[][] = [[], [], []]): QuizDeal => ({
  id: "x01-012-shdc",
  board: [],
  players: NAMES.map((name, i) => ({ name, seat: i + 1, marker: null, cards: cards[i], best: steps[0].best[i] ?? { category: "high_card", cards: [] } })),
  answer: steps[0].answer as QuizDeal["answer"],
  winners: steps[0].winners,
  reason: steps[0].reason,
  steps,
});
const step = (key: Step["key"], answer: StepAnswer, best: (Best | null)[] = [null, null, null]): Step => ({
  key,
  answer,
  winners: typeof answer === "number" ? [answer] : answer === "split" ? [0, 1] : [],
  best,
  reason: { kind: "board", category: "pair" },
});

describe("resultHead", () => {
  it("one-step games: the pot lines as before", () => {
    const d = deal([step("pot", 1)]);
    expect(resultHead(tr("ru"), d, [1], "ru")).toBe("Верно — банк забирает Борис");
    expect(resultHead(tr("ru"), d, [0], "ru")).toBe("Мимо — банк забирает Борис");
    const s = deal([step("pot", "split")]);
    expect(resultHead(tr("ru"), s, ["split"], "ru")).toBe("Верно — банк делится поровну");
    expect(resultHead(tr("en"), s, [2], "en")).toBe("Not quite: the pot is split");
  });
  it("stud: who acts first", () => {
    const d = deal([step("first", 1)]);
    expect(resultHead(tr("ru"), d, [1], "ru")).toBe("Верно — первым ходит Борис");
    expect(resultHead(tr("ru"), d, [2], "ru")).toBe("Мимо — первым ходит Борис");
    expect(resultHead(tr("en"), d, [1], "en")).toBe("Right: Boris acts first");
    expect(resultHead(tr("en"), d, [0], "en")).toBe("Not quite: Boris acts first");
  });
  it("hi-lo: both halves, naming the right answer of the missed ones", () => {
    const d = deal([step("hi", 1), step("lo", 2)]);
    expect(resultHead(tr("ru"), d, [1, 2], "ru")).toBe("Верно: хай — Борис, лоу — Вика");
    expect(resultHead(tr("en"), d, [1, 2], "en")).toBe("Right: hi — Boris, lo — Vika");
    const lo = deal([step("hi", 1), step("lo", 0)]);
    expect(resultHead(tr("ru"), lo, [1, "split"], "ru")).toBe("Мимо: хай верно, лоу — Анна");
    expect(resultHead(tr("en"), lo, [1, "split"], "en")).toBe("Not quite: hi right, lo — Anna");
    const hi = deal([step("hi", "split"), step("lo", 2)]);
    expect(resultHead(tr("ru"), hi, [0, 2], "ru")).toBe("Мимо: лоу верно, хай — делят");
    expect(resultHead(tr("en"), hi, [0, 2], "en")).toBe("Not quite: lo right, hi — split");
    const none = deal([step("hi", 1), step("lo", "none")]);
    expect(resultHead(tr("ru"), none, [0, 2], "ru")).toBe("Мимо: хай — Борис, лоу нет");
    expect(resultHead(tr("en"), none, [0, 2], "en")).toBe("Not quite: hi — Boris, no low");
    expect(resultHead(tr("ru"), none, [1, "none"], "ru")).toBe("Верно: хай — Борис, лоу нет");
  });
});

describe("outcomeLine and pickLine (the mistakes list)", () => {
  it("one-step games", () => {
    expect(outcomeLine(tr("ru"), deal([step("pot", 2)]), "ru")).toBe("банк забирает Вика");
    expect(outcomeLine(tr("ru"), deal([step("pot", "split")]), "ru")).toBe("банк делится поровну");
    expect(pickLine(tr("ru"), deal([step("pot", 2)]), [0], "ru")).toBe("Ваш ответ: Анна");
    expect(pickLine(tr("ru"), deal([step("pot", 2)]), ["split"], "ru")).toBe("Ваш ответ: банк делится поровну");
  });
  it("stud", () => {
    expect(outcomeLine(tr("ru"), deal([step("first", 0)]), "ru")).toBe("первым ходит Анна");
    expect(outcomeLine(tr("en"), deal([step("first", 0)]), "en")).toBe("Anna acts first");
  });
  it("hi-lo: both halves", () => {
    const d = deal([step("hi", 1), step("lo", "none")]);
    expect(outcomeLine(tr("ru"), d, "ru")).toBe("хай — Борис, лоу нет");
    expect(pickLine(tr("ru"), d, [1, "split"], "ru")).toBe("Ваш ответ: хай — Борис, лоу — делят");
    expect(pickLine(tr("en"), d, [1, 0], "en")).toBe("Your answer: hi — Boris, lo — Anna");
  });
});

describe("stepHandLine", () => {
  const low = (cards: string[]): Best => ({ category: "low", cards });
  it("hi-lo: the hand of the hi, the low or «лоу нет»", () => {
    const d = deal([
      step("hi", 0, [{ category: "flush", cards: [] }, { category: "two_pair", cards: [] }, { category: "pair", cards: [] }]),
      step("lo", 0, [low(["7h", "5d", "3c", "2s", "Ah"]), null, null]),
    ]);
    expect(stepHandLine(tr("ru"), d, 0, 0, "ru")).toBe("флеш");
    expect(stepHandLine(tr("ru"), d, 1, 0, "ru")).toBe("лоу 7-5-3-2-A");
    expect(stepHandLine(tr("ru"), d, 1, 1, "ru")).toBe("лоу нет");
    expect(stepHandLine(tr("en"), d, 1, 1, "en")).toBe("no low");
  });
  it("razz: the low; hold'em: the hand; stud: the open hand", () => {
    expect(stepHandLine(tr("ru"), deal([step("pot", 0, [low(["8s", "6h", "4d", "3c", "2s"]), null, null])]), 0, 0, "ru")).toBe("лоу 8-6-4-3-2");
    expect(stepHandLine(tr("ru"), deal([step("pot", 0, [{ category: "full_house", cards: [] }, null, null])]), 0, 0, "ru")).toBe("фулл-хаус");
    const stud = deal([step("first", 0, [{ category: "pair", cards: ["9c", "9d", "4s"] }, { category: "high_card", cards: ["Kh", "Qd", "7c"] }, null])], [["9c", "4s", "9d"], ["Kh", "Qd", "7c"], []]);
    expect(stepHandLine(tr("ru"), stud, 0, 0, "ru")).toBe("пара девяток");
    expect(stepHandLine(tr("ru"), stud, 0, 1, "ru")).toBe("K-Q-7");
    const third = deal([step("first", 1, [{ category: "high_card", cards: ["5h"] }, { category: "high_card", cards: ["2c"] }, { category: "high_card", cards: ["Ks"] }])], [["5h"], ["2c"], ["Ks"]]);
    expect([0, 1, 2].map((i) => stepHandLine(tr("ru"), third, 0, i, "ru"))).toEqual(["", "", ""]);
  });
});
