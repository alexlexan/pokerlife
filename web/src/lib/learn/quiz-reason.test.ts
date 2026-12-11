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
  [{ kind: "category", win: "royal_flush", lose: "trips" }, "Роял-флеш сильнее, чем тройка.", "Royal flush beats three of a kind."],
  [{ kind: "rank", category: "pair", part: "kicker", win: "A", lose: "J", pos: 2 }, "Пара у обоих — решает кикер: A против J.", "Pair for both — the kicker decides: A vs J."],
  [{ kind: "rank", category: "two_pair", part: "second_pair", win: "9", lose: "6", pos: 2 }, "Две пары у обоих — решает вторая пара: 9 против 6.", "Two pair for both — the second pair decides: 9 vs 6."],
  [{ kind: "rank", category: "full_house", part: "fh_trips", win: "Q", lose: "9", pos: 1 }, "Фулл-хаус у обоих — решает тройка: Q против 9.", "Full house for both — the three of a kind decides: Q vs 9."],
  [{ kind: "rank", category: "flush", part: "top", win: "A", lose: "K", pos: 1 }, "Флеш у обоих — решает старшая карта: A против K.", "Flush for both — the top card decides: A vs K."],
  [{ kind: "rank", category: "flush", part: "card", win: "Q", lose: "J", pos: 2 }, "Флеш у обоих — решает 2-я карта: Q против J.", "Flush for both — the 2nd card decides: Q vs J."],
  [{ kind: "board", category: "straight" }, "Играет стол: ни у кого нет руки лучше, чем пять карт борда.", "The board plays: no one beats the five community cards."],
  [{ kind: "same", category: "high_card" }, "У делящих банк одна и та же пятёрка — старшая карта.", "The players who split hold the same five cards: high card."],
];

describe("reasonText", () => {
  it.each(cases)("%o", (r, ruText, enText) => {
    expect(reasonText(tr("ru"), r, "ru")).toBe(ruText);
    expect(reasonText(tr("en"), r, "en")).toBe(enText);
  });
});
