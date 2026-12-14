// api/src/lib/learn/quiz-omaha-hi-lo.test.ts — the Omaha hi-lo «Кто что забирает?» pool (quiz-deals-omaha-hi-lo.ts).
import { describe, it, expect } from "vitest";
import { OMAHA_HI_LO_DEALS } from "./quiz-deals-omaha-hi-lo";
import { answerOf, answersOf, parseDealId, pickQuiz, verifyQuiz, type QuizStepAnswer } from "./quiz";
import { GAMES } from "./quiz-games";
import type { QuizDealSource } from "./quiz-deals";

/** A seeded PRNG (mulberry32), so runs are reproducible. */
function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Hi = 0 | 1 | 2 | "split";
type Lo = 0 | 1 | 2 | "split" | "none";
// Worked out by hand from the comments in quiz-deals-omaha-hi-lo.ts (hi: two from the hand + three from the board;
// lo: two other low ranks from the hand + three other low ranks from the board, all ≤ 8), not with the evaluator:
// [who takes the hi, who takes the lo].
const GOLDEN: Record<string, [Hi, Lo]> = {
  o801: [1, 0], o802: [0, 0], o803: [1, "none"], o804: [1, 0], o805: [2, 1], o806: [0, 0],
  o807: [1, "none"], o808: [1, 0], o809: [0, 1], o810: [0, 0], o811: [2, 1], o812: [2, 0],
  o813: [2, 1], o814: [2, 0], o815: [1, "split"], o816: [2, "split"], o817: ["split", "none"], o818: [2, "none"],
  o819: [2, 0], o820: [0, 0], o821: [2, "split"], o822: [1, 0], o823: ["split", 1], o824: [0, 1],
  o825: [0, 1], o826: [2, "none"], o827: [1, 0], o828: [1, 0], o829: [1, "none"], o830: [2, "none"],
  o831: [0, 0], o832: [1, 1], o833: ["split", 1], o834: [1, "split"], o835: [1, 1], o836: [2, 1],
};

const steps = (d: QuizDealSource) => GAMES["omaha-hi-lo"].grade(d).steps;
const rank = (c: string) => c[0];
const isLow = (c: string) => "A2345678".includes(rank(c));
const lowRanksOnBoard = (d: QuizDealSource) => new Set(d.board.filter(isLow).map(rank));

describe("Omaha hi-lo quiz pool", () => {
  it("has ≥ 36 deals with unique o8-ids, 12 easy / 12 medium / 12 hard", () => {
    expect(OMAHA_HI_LO_DEALS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(OMAHA_HI_LO_DEALS.map((d) => d.id)).size).toBe(OMAHA_HI_LO_DEALS.length);
    for (const d of OMAHA_HI_LO_DEALS) expect(d.id).toMatch(/^o8\d\d$/);
    for (const level of ["easy", "medium", "hard"]) expect(OMAHA_HI_LO_DEALS.filter((d) => d.level === level)).toHaveLength(12);
  });
  it.each(OMAHA_HI_LO_DEALS.map((d) => [d.id, d] as const))("%s: 5 on the board, 4 a hand, no card twice", (_id, d) => {
    expect(d.board).toHaveLength(5);
    for (const p of d.players) expect(p.cards).toHaveLength(4);
    const all = [...d.board, ...d.players.flatMap((p) => p.cards)];
    for (const c of all) expect(c).toMatch(/^[2-9TJQKA][shdc]$/);
    expect(new Set(all).size).toBe(17);
  });
  it("composition: no lows, scoops, split lows, split highs (never easy), only lows", () => {
    const g = OMAHA_HI_LO_DEALS.map((d) => ({ d, s: steps(d) }));
    const noLow = g.filter(({ s }) => s[1].reason.kind === "noLow");
    expect(noLow.length).toBeGreaterThanOrEqual(6);
    expect(noLow.filter(({ s }) => s[1].reason.kind === "noLow" && s[1].reason.why === "board").length).toBeGreaterThanOrEqual(3);
    expect(noLow.filter(({ s }) => s[1].reason.kind === "noLow" && s[1].reason.why === "hand").length).toBeGreaterThanOrEqual(2);
    const scoops = g.filter(({ s }) => s[0].winners.length === 1 && s[1].winners.length === 1 && s[0].winners[0] === s[1].winners[0]);
    expect(scoops.length).toBeGreaterThanOrEqual(4);
    expect(g.filter(({ s }) => s[1].winners.length > 1).length).toBeGreaterThanOrEqual(4);
    const hiSplits = g.filter(({ s }) => s[0].winners.length > 1);
    expect(hiSplits.length).toBeGreaterThanOrEqual(2);
    expect(hiSplits.every(({ d }) => d.level !== "easy")).toBe(true);
    expect(g.filter(({ s }) => s[1].reason.kind === "onlyLow").length).toBeGreaterThanOrEqual(3);
  });
  it("trap: three low ranks on the board, an ace and no other low card in the hand — no low (≥ 2 deals)", () => {
    const hits = OMAHA_HI_LO_DEALS.filter((d) => {
      if (lowRanksOnBoard(d).size < 3) return false;
      const lo = steps(d)[1];
      return d.players.some((p, i) => p.cards.filter(isLow).length === 1 && p.cards.some((c) => rank(c) === "A") && lo.best[i] === null);
    });
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });
  it("trap: A-A-2-x in the hand still makes a low with A-2, and it takes the low (≥ 2 deals)", () => {
    const hits = OMAHA_HI_LO_DEALS.filter((d) => {
      const lo = steps(d)[1];
      return d.players.some((p, i) => {
        const r = p.cards.map(rank);
        return r.filter((x) => x === "A").length === 2 && r.includes("2") && lo.winners.includes(i)
          && lo.best[i]!.cards.map(rank).filter((x) => x === "A" || x === "2").length === 2;
      });
    });
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });
  it("trap: a paired board with three low cards but two low ranks — no low (≥ 2 deals)", () => {
    const hits = OMAHA_HI_LO_DEALS.filter((d) => {
      const lows = d.board.filter(isLow);
      const lo = steps(d)[1];
      return lows.length >= 3 && lowRanksOnBoard(d).size === 2 && lo.winners.length === 0
        && lo.reason.kind === "noLow" && lo.reason.why === "board";
    });
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });
  it("trap: the wheel A-2-3-4-5 is the hi straight and the best low — a scoop (≥ 2 deals)", () => {
    const wheel = "5432A";
    const hits = OMAHA_HI_LO_DEALS.filter((d) => {
      const [hi, lo] = steps(d);
      if (hi.winners.length !== 1 || lo.winners.join() !== hi.winners.join()) return false;
      const w = hi.winners[0];
      const hiRanks = hi.best[w]!.cards.map(rank).sort().join();
      return hi.best[w]!.category === "straight" && hiRanks === [...wheel].sort().join()
        && lo.best[w]!.cards.map(rank).join("") === wheel;
    });
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });
  it("the deciding low card named in the comments is the evaluator's", () => {
    const lo = (id: string) => steps(OMAHA_HI_LO_DEALS.find((d) => d.id === id)!)[1].reason;
    expect(lo("o801")).toEqual({ kind: "low", win: "5", lose: "7", pos: 2 });
    expect(lo("o813")).toEqual({ kind: "low", win: "4", lose: "5", pos: 2 });
    expect(lo("o814")).toEqual({ kind: "low", win: "4", lose: "5", pos: 3 });
    expect(lo("o824")).toEqual({ kind: "low", win: "2", lose: "3", pos: 4 });
    expect(lo("o825")).toEqual({ kind: "low", win: "7", lose: "8", pos: 1 });
  });
  it("the golden table covers every deal", () => {
    expect(Object.keys(GOLDEN).sort()).toEqual(OMAHA_HI_LO_DEALS.map((d) => d.id).sort());
  });
  it.each(OMAHA_HI_LO_DEALS.map((d) => [d.id, d] as const))("%s: hi and lo match the hand-worked table", (id, d) => {
    expect(answersOf(d, "omaha-hi-lo")).toEqual(GOLDEN[id]);
  });
});

describe("Omaha hi-lo pickQuiz / verifyQuiz", () => {
  const runs = Array.from({ length: 200 }, (_, i) => pickQuiz(seeded(i + 1), "omaha-hi-lo"));
  it("10 distinct base deals, 3 easy / 4 medium / 3 hard in order, two steps, 1–2 hi splits, each seat takes the hi ≥ 2", () => {
    for (const q of runs) {
      expect(q).toHaveLength(10);
      expect(new Set(q.map((d) => d.id.split("-")[0])).size).toBe(10);
      expect(q.map((d) => parseDealId(d.id, "omaha-hi-lo")!.base.level))
        .toEqual([...Array(3).fill("easy"), ...Array(4).fill("medium"), ...Array(3).fill("hard")]);
      for (const d of q) expect(d.steps.map((s) => s.key)).toEqual(["hi", "lo"]);
      const splits = q.filter((d) => d.answer === "split").length;
      expect(splits).toBeGreaterThanOrEqual(1);
      expect(splits).toBeLessThanOrEqual(2);
      for (const seat of [0, 1, 2]) expect(q.filter((d) => d.answer === seat).length).toBeGreaterThanOrEqual(2);
    }
  });
  it("verifyQuiz: right arrays — true; right hi with a wrong lo — false; a single value (hi only) — false", () => {
    const q = pickQuiz(seeded(7), "omaha-hi-lo");
    const right = q.map((d) => ({ id: d.id, answer: d.steps.map((s) => s.answer) }));
    expect(verifyQuiz(right, "omaha-hi-lo")).toBe(true);
    const otherLo = (a: QuizStepAnswer): QuizStepAnswer => (a === "none" ? 0 : "none");
    const wrongLo = right.map((r, i) => (i === 4 ? { ...r, answer: [r.answer[0], otherLo(r.answer[1])] } : r));
    expect(verifyQuiz(wrongLo, "omaha-hi-lo")).toBe(false);
    const hiOnly = q.map((d) => ({ id: d.id, answer: d.answer }));
    expect(verifyQuiz(hiOnly, "omaha-hi-lo")).toBe(false);
    for (const g of ["holdem", "omaha", "razz"] as const) expect(verifyQuiz(right, g)).toBe(false);
  });
  it("answerOf is the hi (the first step)", () => {
    for (const d of OMAHA_HI_LO_DEALS) expect(answerOf(d, "omaha-hi-lo")).toBe(GOLDEN[d.id][0]);
  });
});

describe("Omaha hi-lo: «no low — nobody has two low cards in hand» is literally true", () => {
  const lowRanks = (cards: string[]) => new Set(cards.map((c) => (c[0] === "A" ? 1 : Number(c[0]))).filter((r) => r >= 1 && r <= 8));
  it.each(OMAHA_HI_LO_DEALS.filter((d) => {
    const r = GAMES["omaha-hi-lo"].grade(d).steps[1].reason;
    return r.kind === "noLow" && r.why === "hand";
  }).map((d) => [d.id, d] as const))("%s: every hand holds at most one distinct low rank", (_id, d) => {
    for (const p of d.players) expect(lowRanks(p.cards).size).toBeLessThanOrEqual(1);
  });
});
