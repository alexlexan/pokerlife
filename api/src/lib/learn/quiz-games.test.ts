// api/src/lib/learn/quiz-games.test.ts — the game definitions; hold'em itself is guarded by quiz.test.ts.
import { describe, expect, it } from "vitest";
import { GAMES, QUIZ_GAMES, type QuizDealSource } from "./quiz-games";
import { parseDealId, pickQuiz, toDto, verifyQuiz } from "./quiz";
import { ANNA, BORIS, VIKA, studDeal } from "./quiz-deals";
import { parseCard } from "./hands";

const players = (cards: string[]): QuizDealSource["players"] => [
  { name: ANNA, seat: 1, cards: cards[0].split(" ") },
  { name: BORIS, seat: 3, cards: cards[1].split(" ") },
  { name: VIKA, seat: 5, cards: cards[2].split(" ") },
];
const deal = (id: string, board: string, cards: string[]): QuizDealSource =>
  ({ id, level: "easy", board: board ? board.split(" ") : [], players: players(cards) });

describe("quiz games", () => {
  it("lists the games", () => expect(QUIZ_GAMES).toEqual(["holdem", "omaha", "short-deck", "razz", "stud", "omaha-hi-lo"]));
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
  it("stud, third street: the lowest door card brings in; equal ranks — the lower suit", () => {
    const g = GAMES.stud.grade(deal("st99", "", ["5d", "2h", "Kc"])).steps[0];
    expect(g).toMatchObject({ key: "first", winners: [1], reason: { kind: "bringIn", win: "2", lose: "5" } });
    expect(g.best).toEqual([{ category: "high_card", cards: ["5d"] }, { category: "high_card", cards: ["2h"] }, { category: "high_card", cards: ["Kc"] }]);
    const s = GAMES.stud.grade(deal("st98", "", ["2d", "2c", "Ac"])).steps[0];
    expect(s).toMatchObject({ winners: [1], reason: { kind: "bringInSuit", rank: "2", win: "c", lose: "d" } });
    expect(GAMES.stud.grade(deal("st97", "", ["Ac", "Kd", "Qh"])).steps[0].winners).toEqual([2]); // the ace is high
  });
  it("stud, later streets: the best open hand acts first", () => {
    const a = GAMES.stud.grade(deal("st96", "", ["3c 3d", "As Kh", "Qd Jd"])).steps[0];
    expect(a).toMatchObject({ key: "first", winners: [0], reason: { kind: "category", win: "pair", lose: "high_card" } });
    const k = GAMES.stud.grade(deal("st95", "", ["9c 9d Kh", "9s 9h Qd", "2c 5d 7h"])).steps[0];
    expect(k).toMatchObject({ winners: [0], reason: { kind: "up", category: "pair", win: "K", lose: "Q", pos: 2 } });
    expect(k.best[0]).toEqual({ category: "pair", cards: ["9c", "9d", "Kh"] });
    const h = GAMES.stud.grade(deal("st94", "", ["Ac 7d 4h 2s", "Ad 7c 5h 3s", "Kc Qd Jh 9s"])).steps[0];
    expect(h).toMatchObject({ winners: [1], reason: { kind: "up", category: "high_card", win: "5", lose: "4", pos: 3 } });
  });
  it("studDeal: open cards only, seats 1–3, no markers, no board", () => {
    const d = studDeal(7, "easy", ["Kh 9c", "2s 2d", "Ah Qs"]);
    expect(d).toMatchObject({ id: "st07", level: "easy", board: [] });
    expect(d.players.map((p) => [p.seat, p.marker, p.cards])).toEqual([[1, undefined, ["Kh", "9c"]], [2, undefined, ["2s", "2d"]], [3, undefined, ["Ah", "Qs"]]]);
  });
  it("Omaha hi-lo: hi and lo to different players", () => {
    const g = GAMES["omaha-hi-lo"].grade(deal("o899", "2h 5h 8h Kd Qc", ["Ah 3c Td Js", "Kh Kc 9s 9d", "7s 6c 4d Jh"]));
    expect(g.steps.map((s) => [s.key, s.winners])).toEqual([["hi", [1]], ["lo", [0]]]);
    // hi: Boris, trip kings (Anna has one heart — no flush); lo: Anna 8-5-3-2-A against Vika 8-6-5-4-2
    expect(g.steps[0].reason).toEqual({ kind: "category", win: "trips", lose: "high_card" });
    expect(g.steps[1].reason).toEqual({ kind: "low", win: "5", lose: "6", pos: 2 });
    expect(g.steps[1].best).toEqual([
      { category: "low", cards: ["8h", "5h", "3c", "2h", "Ah"] }, null, { category: "low", cards: ["8h", "6c", "5h", "4d", "2h"] },
    ]);
  });
  it("Omaha hi-lo: no low when the board has two low cards", () => {
    const lo = GAMES["omaha-hi-lo"].grade(deal("o898", "2h 5c Kd Qc Js", ["Ah 3c Td 9s", "Kh Kc 9d 8d", "7s 6c 4d Jh"])).steps[1];
    expect(lo).toMatchObject({ key: "lo", winners: [], reason: { kind: "noLow", why: "board" } });
    expect(lo.best).toEqual([null, null, null]);
  });
  it("Omaha hi-lo: no low when three low board cards are there but no hand has two other low cards", () => {
    const lo = GAMES["omaha-hi-lo"].grade(deal("o895", "2h 5c 8d Kc Js", ["Ah Ad Td 9s", "Kh Kd Qh Qd", "Ts Tc 9c 9h"])).steps[1];
    expect(lo).toMatchObject({ winners: [], reason: { kind: "noLow", why: "hand" } });
  });
  it("Omaha hi-lo: a shared low is a split", () => {
    const lo = GAMES["omaha-hi-lo"].grade(deal("o897", "3h 6c 7d Kc Js", ["Ah 2c Td 9s", "As 2d Qh Qd", "Kh Kd 8s 8c"])).steps[1];
    expect(lo).toMatchObject({ winners: [0, 1], reason: { kind: "same", category: "low", shared: 2 } });
  });
  it("Omaha hi-lo: the only low", () => {
    const lo = GAMES["omaha-hi-lo"].grade(deal("o896", "2h 5c 8d Kc Js", ["Ah 3c Td 9s", "Kh Kd Qh Qd", "Ts Tc 9c 9h"])).steps[1];
    expect(lo).toMatchObject({ winners: [0], reason: { kind: "onlyLow" } });
  });
  it("Omaha hi-lo: toDto sends both steps; players' best hands are the hi", () => {
    const dto = toDto(deal("o899", "2h 5h 8h Kd Qc", ["Ah 3c Td Js", "Kh Kc 9s 9d", "7s 6c 4d Jh"]), "omaha-hi-lo");
    expect(dto.steps.map((s) => [s.key, s.answer])).toEqual([["hi", 1], ["lo", 0]]);
    expect([dto.answer, dto.winners]).toEqual([1, [1]]);
    expect(dto.players[1].best.category).toBe("trips");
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
