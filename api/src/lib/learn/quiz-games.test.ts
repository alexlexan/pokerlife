// api/src/lib/learn/quiz-games.test.ts — the game definitions; hold'em itself is guarded by quiz.test.ts.
import { describe, expect, it } from "vitest";
import { GAMES, QUIZ_GAMES, type QuizDealSource } from "./quiz-games";
import { parseDealId, pickQuiz, toDto, verifyQuiz } from "./quiz";
import { ANNA, BORIS, VIKA } from "./quiz-deals";
import { parseCard } from "./hands";

const players = (cards: string[]): QuizDealSource["players"] => [
  { name: ANNA, seat: 1, cards: cards[0].split(" ") },
  { name: BORIS, seat: 3, cards: cards[1].split(" ") },
  { name: VIKA, seat: 5, cards: cards[2].split(" ") },
];
const deal = (id: string, board: string, cards: string[]): QuizDealSource =>
  ({ id, level: "easy", board: board ? board.split(" ") : [], players: players(cards) });

describe("quiz games", () => {
  it("lists four games", () => expect(QUIZ_GAMES).toEqual(["holdem", "omaha", "short-deck", "razz"]));
  it("holdem ids keep their bare d-prefix; ids of one game are not accepted by another", () => {
    const [d] = pickQuiz(Math.random, "holdem");
    expect(d.id).toMatch(/^d\d\d-/);
    expect(parseDealId(d.id, "holdem")).not.toBeNull();
    expect(parseDealId(d.id, "omaha")).toBeNull();
    expect(verifyQuiz(pickQuiz(Math.random, "holdem").map((x) => ({ id: x.id, answer: x.answer })), "omaha")).toBe(false);
  });
  it.each(QUIZ_GAMES.flatMap((g) => GAMES[g].deals.map((d) => [d.id, g, d] as const)))(
    "%s: the %s shape — cards per hand and on the board, card format, lowest rank, no card twice",
    (_id, g, d) => {
      const { hole, board, minRank = 2 } = GAMES[g].shape;
      expect(d.board).toHaveLength(board);
      for (const p of d.players) expect(hole).toContain(p.cards.length);
      expect(new Set(d.players.map((p) => p.cards.length)).size).toBe(1);
      const all = [...d.board, ...d.players.flatMap((p) => p.cards)];
      for (const c of all) {
        expect(c).toMatch(/^[2-9TJQKA][shdc]$/);
        expect(parseCard(c).rank).toBeGreaterThanOrEqual(minRank);
      }
      expect(new Set(all).size).toBe(all.length);
    },
  );
  it("every game's base ids carry its prefix", () => {
    for (const g of QUIZ_GAMES) for (const d of GAMES[g].deals) expect(d.id.startsWith(GAMES[g].prefix)).toBe(true);
  });
});

describe("grading", () => {
  it("short deck: a flush beats a full house; A-6-7-8-9 is a straight", () => {
    const g = GAMES["short-deck"].grade(deal("sd99", "As 8s 9s Kd Kh", ["Ks 7s", "Kc 9d", "6d 7d"])).steps[0];
    expect(g.winners).toEqual([0]);
    expect(g.best.map((b) => b?.category)).toEqual(["flush", "full_house", "straight"]);
    expect(g.reason).toEqual({ kind: "category", win: "flush", lose: "full_house" });
  });
  it("Omaha: the board's flush needs two hearts in the hand", () => {
    const g = GAMES.omaha.grade(deal("om99", "2h 5h 8h Th 3c", ["Ah Kd Qc Js", "9h 7h 2c 2d", "Tc Td Jd Qs"])).steps[0];
    expect(g.winners).toEqual([1]);
    expect(g.best.map((b) => b?.category)).toEqual(["high_card", "flush", "trips"]);
  });
  it("Omaha: a tie on equal fives is «same», never «board»", () => {
    const g = GAMES.omaha.grade(deal("om98", "As Ks Qd 7c 2h", ["Jh Td 3c 3d", "Jc Ts 4h 4d", "5c 6d 8h 9s"])).steps[0];
    expect(g.winners).toEqual([0, 1]);
    expect(g.reason).toEqual({ kind: "same", category: "straight", shared: 2 });
  });
  it("razz: the lowest five wins; the reason names the deciding card from the top", () => {
    const g = GAMES.razz.grade(deal("rz99", "", ["8s 6d 4c 3h 2s Kd Kc", "8d 7c 3s 2h Ac Qd Qh", "9c 5h 4d 3c As Jd Js"])).steps[0];
    expect(g.winners).toEqual([0]);
    expect(g.best[0]).toEqual({ category: "low", cards: ["8s", "6d", "4c", "3h", "2s"] });
    expect(g.reason).toEqual({ kind: "low", win: "6", lose: "7", pos: 2 });
  });
  it("razz: equal lows split", () => {
    const g = GAMES.razz.grade(deal("rz98", "", ["8s 6d 4c 3h 2s Kd Kc", "8d 6c 4s 3d 2h Qd Qh", "9c 5h 4d 3c As Jd Js"])).steps[0];
    expect(g.winners).toEqual([0, 1]);
    expect(g.reason).toEqual({ kind: "same", category: "low", shared: 2 });
  });
  it("the old games grade in one «pot» step", () => {
    for (const g of ["holdem", "omaha", "short-deck", "razz"] as const)
      expect(GAMES[g].grade(GAMES[g].deals[0]).steps.map((s) => s.key)).toEqual(["pot"]);
  });
  it("toDto takes the best hands, winners and reason from the game", () => {
    const dto = toDto(deal("rz99", "", ["8s 6d 4c 3h 2s Kd Kc", "8d 7c 3s 2h Ac Qd Qh", "9c 5h 4d 3c As Jd Js"]), "razz");
    expect(dto.answer).toBe(0);
    expect(dto.board).toEqual([]);
    expect(dto.players[1].best).toEqual({ category: "low", cards: ["8d", "7c", "3s", "2h", "Ac"] });
    expect(dto.reason.kind).toBe("low");
  });
});
