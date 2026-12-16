// api/src/lib/learn/quiz-razz.test.ts — the razz «Чья рука ниже?» pool (quiz-deals-razz.ts).
import { describe, it, expect } from "vitest";
import { RAZZ_DEALS } from "./quiz-deals-razz";
import { answerOf, parseDealId, pickQuiz, reasonOf, toDto, verifyQuiz, type QuizAnswer } from "./quiz";

/** A seeded PRNG (mulberry32), so runs are reproducible. */
function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Worked out by hand from quiz-deals-razz.ts (A-5 low: the five lowest distinct ranks, ace = 1), not with the
// evaluator: [winner, the winner's low from the top card down].
const GOLDEN: Record<string, [QuizAnswer, string]> = {
  rz01: [0, "7642A"], rz02: [1, "7652A"], rz03: [2, "6532A"], rz04: [0, "8543A"],
  rz05: [1, "6542A"], rz06: [2, "7432A"], rz07: [0, "87532"], rz08: [1, "7643A"],
  rz09: [2, "85432"], rz10: [0, "6543A"], rz11: [1, "7532A"], rz12: [2, "8632A"],
  rz13: [0, "7432A"], rz14: [1, "96542"], rz15: [2, "5432A"], rz16: [1, "8632A"],
  rz17: [1, "87432"], rz18: [0, "65432"], rz19: ["split", "8642A"], rz20: [0, "7532A"],
  rz21: [2, "8732A"], rz22: ["split", "5432A"], rz23: [1, "8532A"], rz24: [2, "8542A"],
  rz25: [1, "86432"], rz26: [0, "7642A"], rz27: ["split", "7543A"], rz28: [2, "76432"],
  rz29: [0, "65432"], rz30: ["split", "8632A"], rz31: [0, "8643A"], rz32: ["split", "7653A"],
  rz33: [1, "8765A"], rz34: [2, "7532A"], rz35: [1, "8732A"], rz36: [1, "8642A"],
};

describe("Razz quiz pool", () => {
  it("has ≥ 36 deals with unique rz-ids", () => {
    expect(RAZZ_DEALS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(RAZZ_DEALS.map((d) => d.id)).size).toBe(RAZZ_DEALS.length);
    for (const d of RAZZ_DEALS) expect(d.id).toMatch(/^rz\d\d$/);
  });
  it.each(RAZZ_DEALS.map((d) => [d.id, d] as const))("%s: ≥ 5 distinct ranks in each hand (razzBest needs five)", (_id, d) => {
    for (const p of d.players) expect(new Set(p.cards.map((c) => c[0])).size).toBeGreaterThanOrEqual(5);
  });
  it("12 easy, 12 medium, 12 hard; ≥ 4 splits, none easy", () => {
    for (const level of ["easy", "medium", "hard"]) expect(RAZZ_DEALS.filter((d) => d.level === level)).toHaveLength(12);
    const splits = RAZZ_DEALS.filter((d) => answerOf(d, "razz") === "split");
    expect(splits.length).toBeGreaterThanOrEqual(4);
    expect(splits.every((d) => d.level !== "easy")).toBe(true);
  });
  it("a flush is at most five cards of a suit (a hand of seven in one suit reads as a puzzle, not a hand)", () => {
    for (const d of RAZZ_DEALS) for (const p of d.players)
      for (const suit of "shdc") expect(p.cards.filter((c) => c[1] === suit).length, d.id).toBeLessThanOrEqual(5);
  });
  it("the deciding card named in the comments is the evaluator's", () => {
    const at = (id: string) => reasonOf(RAZZ_DEALS.find((d) => d.id === id)!, "razz");
    expect(at("rz16")).toEqual({ kind: "low", win: "3", lose: "4", pos: 3 });
    expect(at("rz21")).toEqual({ kind: "low", win: "8", lose: "9", pos: 1 });
    expect(at("rz25")).toEqual({ kind: "low", win: "6", lose: "7", pos: 2 });
    expect(at("rz31")).toEqual({ kind: "low", win: "A", lose: "2", pos: 5 });
    expect(at("rz35")).toEqual({ kind: "low", win: "3", lose: "6", pos: 3 });
  });
  it("the golden table covers every deal", () => {
    expect(Object.keys(GOLDEN).sort()).toEqual(RAZZ_DEALS.map((d) => d.id).sort());
  });
  it.each(RAZZ_DEALS.map((d) => [d.id, d] as const))("%s: winner and low match the hand-worked table", (id, d) => {
    const [answer, low] = GOLDEN[id];
    expect(answerOf(d, "razz")).toBe(answer);
    const dto = toDto(d, "razz");
    for (const w of dto.winners) expect(dto.players[w].best.cards.map((c) => c[0]).join("")).toBe(low);
  });
});

describe("Razz pickQuiz / verifyQuiz", () => {
  const runs = Array.from({ length: 200 }, (_, i) => pickQuiz(seeded(i + 1), "razz"));
  it("10 distinct base deals, 3 easy / 4 medium / 3 hard in order, 1–2 splits, each seat wins ≥ 2", () => {
    for (const q of runs) {
      expect(q).toHaveLength(10);
      expect(new Set(q.map((d) => d.id.split("-")[0])).size).toBe(10);
      expect(q.map((d) => parseDealId(d.id, "razz")!.base.level))
        .toEqual([...Array(3).fill("easy"), ...Array(4).fill("medium"), ...Array(3).fill("hard")]);
      const splits = q.filter((d) => d.answer === "split").length;
      expect(splits).toBeGreaterThanOrEqual(1);
      expect(splits).toBeLessThanOrEqual(2);
      for (const seat of [0, 1, 2]) expect(q.filter((d) => d.answer === seat).length).toBeGreaterThanOrEqual(2);
    }
  });
  it("verifyQuiz accepts 10 right answers and rejects them as another game", () => {
    const right = pickQuiz(seeded(7), "razz").map((d) => ({ id: d.id, answer: d.answer }));
    expect(verifyQuiz(right, "razz")).toBe(true);
    for (const g of ["holdem", "omaha", "short-deck"] as const) expect(verifyQuiz(right, g)).toBe(false);
  });
});
