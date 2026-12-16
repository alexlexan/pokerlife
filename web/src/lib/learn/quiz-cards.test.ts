import { describe, it, expect } from "vitest";
import { createTranslator } from "next-intl";
import type { QuizDeal } from "@/types/api";
import ru from "../../../messages/ru.json";
import en from "../../../messages/en.json";
import { dealCards, lowLabel, studLabel } from "./quiz-cards";

const tr = (locale: "ru" | "en") => {
  const t = createTranslator({ locale, messages: locale === "ru" ? ru : en, namespace: "learn" });
  return (key: string, values?: Record<string, string | number>) => (t as unknown as (k: string, v?: object) => string)(key, values);
};

const player = (cards: string[], best: string[], category: QuizDeal["players"][number]["best"]["category"] = "pair") =>
  ({ name: { ru: "А", en: "A" }, seat: 1, marker: null, cards, best: { category, cards: best } });

const holdem: QuizDeal = {
  id: "d01-012-shdc",
  board: ["Ks", "9h", "7d", "4c", "2s"],
  players: [
    player(["Kh", "Qc"], ["Kh", "Ks", "Qc", "9h", "7d"]),
    player(["Kd", "Jd"], ["Kd", "Ks", "Jd", "9h", "7d"]),
    player(["9c", "9d"], ["9c", "9d", "9h", "Ks", "7d"], "trips"),
  ],
  answer: 2,
  winners: [2],
  reason: { kind: "category", win: "trips", lose: "pair" },
  steps: [],
};

describe("dealCards", () => {
  it("shows plain cards before the answer", () => {
    const c = dealCards("holdem", holdem, false);
    expect(c.board).toEqual(holdem.board);
    expect(c.hands[2]).toEqual(["9c", "9d"]);
  });
  it("hold'em: lifts the winner's five, dims the rest of the board, leaves the losers' cards alone", () => {
    const c = dealCards("holdem", holdem, true);
    expect(c.board).toEqual([{ c: "Ks", state: "win" }, { c: "9h", state: "win" }, { c: "7d", state: "win" }, { c: "4c", state: "dim" }, { c: "2s", state: "dim" }]);
    expect(c.hands[2]).toEqual([{ c: "9c", state: "win" }, { c: "9d", state: "win" }]);
    expect(c.hands[0]).toEqual(["Kh", "Qc"]);
  });
  it("Omaha: the winner's two hole cards that play are lifted, the other two dimmed", () => {
    const omaha: QuizDeal = {
      ...holdem,
      id: "om01-012-shdc",
      players: [
        player(["Kh", "Qc", "3h", "3d"], ["Kh", "Ks", "Qc", "9h", "7d"]),
        player(["Kd", "Jd", "5s", "6s"], ["Kd", "Ks", "Jd", "9h", "7d"]),
        player(["9c", "9d", "Ah", "Th"], ["9c", "9d", "9h", "Ks", "7d"], "trips"),
      ],
    };
    const c = dealCards("omaha", omaha, true);
    expect(c.hands[2]).toEqual([{ c: "9c", state: "win" }, { c: "9d", state: "win" }, { c: "Ah", state: "dim" }, { c: "Th", state: "dim" }]);
    expect(c.hands[0]).toEqual(["Kh", "Qc", "3h", "3d"]);
  });
  it("razz: every player's five low cards stay up (the winner's lifted), the other two are dimmed", () => {
    const razz: QuizDeal = {
      id: "rz01-012-shdc",
      board: [],
      players: [
        player(["As", "2h", "4c", "6d", "7h", "Kc", "Qs"], ["7h", "6d", "4c", "2h", "As"], "low"),
        player(["2d", "3h", "5c", "8s", "9c", "Js", "Jd"], ["Js", "9c", "8s", "5c", "3h", "2d"].slice(1), "low"),
        player(["4s", "5d", "Tc", "Jh", "Kh", "Kd", "Ks"], ["Kh", "Jh", "Tc", "5d", "4s"], "low"),
      ],
      answer: 0,
      winners: [0],
      reason: { kind: "low", win: "7", lose: "9", pos: 1 },
      steps: [],
    };
    const c = dealCards("razz", razz, true);
    expect(c.board).toEqual([]);
    expect(c.hands[0]).toEqual([
      { c: "As", state: "win" }, { c: "2h", state: "win" }, { c: "4c", state: "win" }, { c: "6d", state: "win" }, { c: "7h", state: "win" },
      { c: "Kc", state: "dim" }, { c: "Qs", state: "dim" },
    ]);
    expect(c.hands[1]).toEqual(["2d", "3h", "5c", "8s", "9c", { c: "Js", state: "dim" }, { c: "Jd", state: "dim" }]);
  });
});

describe("dealCards: stud", () => {
  const stud = (cards: string[][], best: { category: QuizDeal["players"][number]["best"]["category"]; cards: string[] }[], first: 0 | 1 | 2, reason: QuizDeal["reason"]): QuizDeal => ({
    id: "st01-012-shdc",
    board: [],
    players: cards.map((c, i) => ({ ...player(c, best[i].cards, best[i].category) })),
    answer: first,
    winners: [first],
    reason,
    steps: [{ key: "first", answer: first, winners: [first], best, reason }],
  });

  it("third street: the bring-in's door card is lifted, the others stay plain", () => {
    const d = stud([["5h"], ["2c"], ["Ks"]], [{ category: "high_card", cards: ["5h"] }, { category: "high_card", cards: ["2c"] }, { category: "high_card", cards: ["Ks"] }], 1, { kind: "bringIn", win: "2", lose: "5" });
    const c = dealCards("stud", d, true);
    expect(c.board).toEqual([]);
    expect(c.hands).toEqual([["5h"], [{ c: "2c", state: "win" }], ["Ks"]]);
    expect(dealCards("stud", d, false).hands).toEqual([["5h"], ["2c"], ["Ks"]]);
  });
  it("later streets: the first to act's made cards are lifted, the kickers stay plain", () => {
    const d = stud(
      [["Ah", "Kd"], ["9c", "4s", "9d"], ["Qh", "Qs", "Jc"]],
      [{ category: "high_card", cards: ["Ah", "Kd"] }, { category: "pair", cards: ["9c", "9d", "4s"] }, { category: "pair", cards: ["Qh", "Qs", "Jc"] }],
      2,
      { kind: "up", category: "pair", win: "Q", lose: "9", pos: 1 },
    );
    const c = dealCards("stud", d, true);
    expect(c.hands[2]).toEqual([{ c: "Qh", state: "win" }, { c: "Qs", state: "win" }, "Jc"]);
    expect(c.hands[0]).toEqual(["Ah", "Kd"]);
    expect(c.hands[1]).toEqual(["9c", "4s", "9d"]);
  });
  it("later streets: a kicker that decides is lifted too", () => {
    const d = stud(
      [["9h", "9s", "Kc"], ["9c", "4s", "9d"], ["2h", "7s"]],
      [{ category: "pair", cards: ["9h", "9s", "Kc"] }, { category: "pair", cards: ["9c", "9d", "4s"] }, { category: "high_card", cards: ["7s", "2h"] }],
      0,
      { kind: "up", category: "pair", win: "K", lose: "4", pos: 2 },
    );
    expect(dealCards("stud", d, true).hands[0]).toEqual([{ c: "9h", state: "win" }, { c: "9s", state: "win" }, { c: "Kc", state: "win" }]);
  });
  it("later streets: high card lifts the cards down to the one that decides", () => {
    const d = stud(
      [["Ah", "Kd", "7c"], ["Ac", "Qs", "9d"], ["2h", "7s", "5d"]],
      [{ category: "high_card", cards: ["Ah", "Kd", "7c"] }, { category: "high_card", cards: ["Ac", "Qs", "9d"] }, { category: "high_card", cards: ["7s", "5d", "2h"] }],
      0,
      { kind: "up", category: "high_card", win: "K", lose: "Q", pos: 2 },
    );
    expect(dealCards("stud", d, true).hands[0]).toEqual([{ c: "Ah", state: "win" }, { c: "Kd", state: "win" }, "7c"]);
  });
  it("later streets: two pair over a pair lifts both pairs", () => {
    const d = stud(
      [["8h", "8s", "3c", "3d"], ["Ac", "As", "Kd", "Qd"], ["2h", "7s", "5d", "Jc"]],
      [{ category: "two_pair", cards: ["8h", "8s", "3c", "3d"] }, { category: "pair", cards: ["Ac", "As", "Kd", "Qd"] }, { category: "high_card", cards: ["Jc", "7s", "5d", "2h"] }],
      0,
      { kind: "category", win: "two_pair", lose: "pair" },
    );
    expect(dealCards("stud", d, true).hands[0]).toEqual([{ c: "8h", state: "win" }, { c: "8s", state: "win" }, { c: "3c", state: "win" }, { c: "3d", state: "win" }]);
  });
});

describe("dealCards: Omaha hi-lo", () => {
  it("shows the hi as Omaha does: the hi winner's two playing hole cards lifted, the other two dimmed", () => {
    const hilo: QuizDeal = {
      ...holdem,
      id: "o801-012-shdc",
      players: [
        player(["Kh", "Qc", "3h", "3d"], ["Kh", "Ks", "Qc", "9h", "7d"]),
        player(["Ad", "2d", "5s", "6s"], ["Ad", "Ks", "2d", "9h", "7d"], "high_card"),
        player(["9c", "9d", "Ah", "Th"], ["9c", "9d", "9h", "Ks", "7d"], "trips"),
      ],
      steps: [
        { key: "hi", answer: 2, winners: [2], best: [], reason: { kind: "category", win: "trips", lose: "pair" } },
        { key: "lo", answer: "none", winners: [], best: [null, null, null], reason: { kind: "noLow", why: "board" } },
      ],
    };
    const c = dealCards("omaha-hi-lo", hilo, true);
    expect(c.hands[2]).toEqual([{ c: "9c", state: "win" }, { c: "9d", state: "win" }, { c: "Ah", state: "dim" }, { c: "Th", state: "dim" }]);
    expect(c.hands[1]).toEqual(["Ad", "2d", "5s", "6s"]);
    expect(c.board[4]).toEqual({ c: "2s", state: "dim" });
  });
});

describe("lowLabel", () => {
  it("reads a low from the top card down, ace as A, ten as 10", () => {
    expect(lowLabel(["8s", "6h", "4d", "3c", "2s"])).toBe("8-6-4-3-2");
    expect(lowLabel(["Th", "7d", "5c", "3s", "Ah"])).toBe("10-7-5-3-A");
  });
});

describe("studLabel", () => {
  const deal = (cards: string[][], best: { category: QuizDeal["players"][number]["best"]["category"]; cards: string[] }[], first: 0 | 1 | 2): QuizDeal => ({
    id: "st01-012-shdc",
    board: [],
    players: cards.map((c, i) => player(c, best[i].cards, best[i].category)),
    answer: first,
    winners: [first],
    reason: { kind: "bringIn", win: "2", lose: "5" },
    steps: [],
  });
  it("third street: «бринг-ин» on the first to act only", () => {
    const d = deal([["5h"], ["2c"], ["Ks"]], [{ category: "high_card", cards: ["5h"] }, { category: "high_card", cards: ["2c"] }, { category: "high_card", cards: ["Ks"] }], 1);
    expect([0, 1, 2].map((i) => studLabel(tr("ru"), d, i))).toEqual([undefined, "бринг-ин", undefined]);
    expect(studLabel(tr("en"), d, 1)).toBe("bring-in");
  });
  it("later streets: the open hand of every row", () => {
    const d = deal(
      [["9c", "4s", "9d"], ["Th", "Ts", "Tc"], ["Kh", "Qd", "7c"]],
      [{ category: "pair", cards: ["9c", "9d", "4s"] }, { category: "trips", cards: ["Th", "Ts", "Tc"] }, { category: "high_card", cards: ["Kh", "Qd", "7c"] }],
      1,
    );
    expect([0, 1, 2].map((i) => studLabel(tr("ru"), d, i))).toEqual(["пара девяток", "тройка десяток", "K-Q-7"]);
    expect([0, 1, 2].map((i) => studLabel(tr("en"), d, i))).toEqual(["pair of nines", "three tens", "K-Q-7"]);
    const two = deal([["Ah", "As", "3c", "3d"], ["2h", "7s", "5d", "Jc"], ["2c", "2s", "Kd", "Qd"]],
      [{ category: "two_pair", cards: ["Ah", "As", "3c", "3d"] }, { category: "high_card", cards: ["Jc", "7s", "5d", "2h"] }, { category: "pair", cards: ["2c", "2s", "Kd", "Qd"] }], 0);
    expect(studLabel(tr("ru"), two, 0)).toBe("две пары");
    expect(studLabel(tr("ru"), two, 2)).toBe("пара двоек");
    expect(studLabel(tr("en"), two, 2)).toBe("pair of deuces");
  });
  it("the street caption", () => {
    expect(tr("ru")("quiz.streetN", { n: 3 })).toBe("3-я улица");
    expect(tr("en")("quiz.streetN", { n: 3 })).toBe("3rd street");
    expect(tr("en")("quiz.streetN", { n: 6 })).toBe("6th street");
  });
});
