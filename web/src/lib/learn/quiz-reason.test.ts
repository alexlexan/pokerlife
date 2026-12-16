import { describe, it, expect } from "vitest";
import { createTranslator } from "next-intl";
import ru from "../../../messages/ru.json";
import en from "../../../messages/en.json";
import { reasonText } from "./quiz-reason";
import type { QuizStepKey } from "./quiz-games";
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
  // razz
  [{ kind: "low", win: "7", lose: "8", pos: 1 }, "Ниже рука с семёркой во главе: 7 против 8.", "The lower hand is seven-high: 7 vs 8."],
  [{ kind: "low", win: "8", lose: "9", pos: 1 }, "Ниже рука с восьмёркой во главе: 8 против 9.", "The lower hand is eight-high: 8 vs 9."],
  [{ kind: "low", win: "6", lose: "7", pos: 2 }, "Старшие карты равны — решает вторая: 6 против 7.", "The top cards are equal — the second card decides: 6 vs 7."],
  [{ kind: "low", win: "A", lose: "2", pos: 5 }, "Старшие карты равны — решает пятая: A против 2.", "The top cards are equal — the fifth card decides: A vs 2."],
  [{ kind: "same", category: "low", shared: 2 }, "Одинаковые пять карт — банк делят.", "The same five low cards — the pot is split."],
];

// stud («Кто ходит первым?», step first) and Omaha hi-lo (steps hi, lo)
const stepCases: [QuizReason, QuizStepKey, string, string][] = [
  [{ kind: "bringIn", win: "2", lose: "5" }, "first", "Младшая карта — двойка: 2 против 5.", "The lowest door card is a deuce: 2 vs 5."],
  [{ kind: "bringIn", win: "8", lose: "J" }, "first", "Младшая карта — восьмёрка: 8 против J.", "The lowest door card is an eight: 8 vs J."],
  [{ kind: "bringIn", win: "K", lose: "A" }, "first", "Младшая карта — король: K против A.", "The lowest door card is a king: K vs A."],
  [{ kind: "bringInSuit", rank: "2", win: "c", lose: "d" }, "first", "Двойки у обоих — решает масть: ♣ младше ♦.", "Both door cards are deuces — the suit decides: ♣ is lower than ♦."],
  [{ kind: "bringInSuit", rank: "Q", win: "h", lose: "s" }, "first", "Дамы у обоих — решает масть: ♥ младше ♠.", "Both door cards are queens — the suit decides: ♥ is lower than ♠."],
  [{ kind: "category", win: "pair", lose: "high_card" }, "first", "Пара сильнее старшей карты.", "A pair beats high card."],
  [{ kind: "category", win: "two_pair", lose: "pair" }, "first", "Две пары сильнее пары.", "Two pair beats a pair."],
  [{ kind: "category", win: "trips", lose: "two_pair" }, "first", "Тройка сильнее двух пар.", "Three of a kind beats two pair."],
  [{ kind: "up", category: "pair", win: "K", lose: "Q", pos: 2 }, "first", "Пары равны — решает кикер: K против Q.", "Pairs are equal — the kicker decides: K vs Q."],
  [{ kind: "up", category: "pair", win: "K", lose: "Q", pos: 1 }, "first", "Пара старше: K против Q.", "The higher pair: K vs Q."],
  [{ kind: "up", category: "two_pair", win: "9", lose: "6", pos: 2 }, "first", "Старшие пары равны — решает вторая пара: 9 против 6.", "The top pairs are equal — the second pair decides: 9 vs 6."],
  [{ kind: "up", category: "high_card", win: "A", lose: "K", pos: 1 }, "first", "Старшая карта: A против K.", "High card: A vs K."],
  [{ kind: "up", category: "high_card", win: "9", lose: "7", pos: 3 }, "first", "Старшие карты равны — решает третья: 9 против 7.", "The top cards are equal — the third card decides: 9 vs 7."],
  // hi: as in Omaha
  [{ kind: "category", win: "flush", lose: "straight" }, "hi", "Флеш сильнее, чем стрит.", "A flush beats a straight."],
  // lo
  [{ kind: "low", win: "7", lose: "8", pos: 1 }, "lo", "Ниже лоу с семёркой во главе: 7 против 8.", "The lower low is seven-high: 7 vs 8."],
  [{ kind: "low", win: "4", lose: "5", pos: 3 }, "lo", "Старшие равны — решает следующая: 4 против 5.", "The top cards are equal — the next one decides: 4 vs 5."],
  [{ kind: "same", category: "low", shared: 2 }, "lo", "Одинаковый лоу у двоих — лоу делят.", "Two players have the same low — the low is split."],
  [{ kind: "same", category: "low", shared: 3 }, "lo", "Одинаковый лоу у всех троих — лоу делят.", "All three have the same low — the low is split."],
  [{ kind: "noLow", why: "board" }, "lo", "Лоу нет: на столе меньше трёх разных карт до восьмёрки.", "No low: fewer than three different cards eight or lower on the board."],
  [{ kind: "noLow", why: "hand" }, "lo", "Лоу нет: ни у кого двух низких карт на руке.", "No low: nobody has two low cards in hand."],
  [{ kind: "onlyLow" }, "lo", "Лоу собрал только один игрок.", "Only one player made a low."],
];

describe("reasonText", () => {
  it.each(cases)("%o", (r, ruText, enText) => {
    expect(reasonText(tr("ru"), r, "ru")).toBe(ruText);
    expect(reasonText(tr("en"), r, "en")).toBe(enText);
  });
  it.each(stepCases)("%o (step %s)", (r, step, ruText, enText) => {
    expect(reasonText(tr("ru"), r, "ru", step)).toBe(ruText);
    expect(reasonText(tr("en"), r, "en", step)).toBe(enText);
  });
});
