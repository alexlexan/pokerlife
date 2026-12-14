import { describe, it, expect } from "vitest";
import type { QuizDeal } from "@/types/api";
import { dealCards, lowLabel } from "./quiz-cards";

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

describe("lowLabel", () => {
  it("reads a low from the top card down, ace as A, ten as 10", () => {
    expect(lowLabel(["8s", "6h", "4d", "3c", "2s"])).toBe("8-6-4-3-2");
    expect(lowLabel(["Th", "7d", "5c", "3s", "Ah"])).toBe("10-7-5-3-A");
  });
});
