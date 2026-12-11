import { describe, it, expect } from "vitest";
import { createTranslator } from "next-intl";
import ru from "../../../messages/ru.json";
import en from "../../../messages/en.json";
import { reasonText } from "./quiz-reason";
import type { QuizReason } from "./quiz-state";

const tr = (locale: "ru" | "en") => {
  const t = createTranslator({ locale, messages: locale === "ru" ? ru : en, namespace: "learn" });
  return (key: string, values?: Record<string, string | number>) => (t as unknown as (k: string, v?: object) => string)(key, values);
};

const cases: [QuizReason, string, string][] = [
  [{ kind: "category", win: "trips", lose: "pair" }, "Тройка сильнее, чем пара.", "Three of a kind beats a pair."],
  [{ kind: "category", win: "flush", lose: "straight" }, "Флеш сильнее, чем стрит.", "A flush beats a straight."],
  [{ kind: "category", win: "royal_flush", lose: "trips" }, "Роял-флеш сильнее, чем тройка.", "A royal flush beats three of a kind."],
  [{ kind: "rank", category: "pair", part: "kicker", win: "A", lose: "J", pos: 2, shared: 2 }, "Пара у обоих — решает кикер: A против J.", "Both have a pair — the kicker decides: A vs J."],
  [{ kind: "rank", category: "pair", part: "pair", win: "Q", lose: "9", pos: 1, shared: 3 }, "Пара у всех троих — решает достоинство пары: Q против 9.", "All three have a pair — the pair decides: Q vs 9."],
  [{ kind: "rank", category: "two_pair", part: "second_pair", win: "9", lose: "6", pos: 2, shared: 2 }, "Две пары у обоих — решает вторая пара: 9 против 6.", "Both have two pair — the second pair decides: 9 vs 6."],
  [{ kind: "rank", category: "full_house", part: "fh_trips", win: "Q", lose: "9", pos: 1, shared: 3 }, "Фулл-хаус у всех троих — решает тройка: Q против 9.", "All three have a full house — the three of a kind decides: Q vs 9."],
  [{ kind: "rank", category: "flush", part: "top", win: "A", lose: "K", pos: 1, shared: 2 }, "Флеш у обоих — решает старшая карта: A против K.", "Both have a flush — the top card decides: A vs K."],
  [{ kind: "rank", category: "flush", part: "card", win: "Q", lose: "J", pos: 2, shared: 2 }, "Флеш у обоих — решает 2-я карта: Q против J.", "Both have a flush — the 2nd card decides: Q vs J."],
  [{ kind: "board", category: "straight" }, "Играет стол: ни у кого нет руки лучше пяти общих карт.", "The board plays: no one beats the five community cards."],
  [{ kind: "same", category: "high_card", shared: 2 }, "У обоих победителей одинаковая пятёрка по достоинствам — старшая карта.", "Both winners have the same five-card hand by rank (high card), so the pot is split."],
  [{ kind: "same", category: "pair", shared: 3 }, "У всех троих одинаковая пятёрка по достоинствам — пара.", "All three players have the same five-card hand by rank (pair), so the pot is split."],
];

describe("reasonText", () => {
  it.each(cases)("%o", (r, ruText, enText) => {
    expect(reasonText(tr("ru"), r, "ru")).toBe(ruText);
    expect(reasonText(tr("en"), r, "en")).toBe(enText);
  });
});
