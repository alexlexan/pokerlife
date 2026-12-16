import { describe, expect, it } from "vitest";
import { indexOf } from "./deck";
import { EXACT_LIMIT, equityExact, equitySample, maxStdErr, newTally, planMode, simBatch, toResult } from "./equity";
import { mulberry32 } from "./rng";

const cards = (s: string) => (s ? s.split(" ").map(indexOf) : []);
const hands = (...hs: string[]) => hs.map(cards);

const NLH_FLOP = {
  hands: hands("As Ks", "Qh Qd", "Jc Tc", "9d 9s", "Ah 5h", "8s 7s", "Kd Qc", "6c 6d"),
  board: cards("Kh Ts 4s"),
  equity: [0.608, 0.0161, 0.1288, 0.0777, 0.0739, 0.0341, 0.0161, 0.0455],
  win: [0.6004, 0.0095, 0.1288, 0.0777, 0.0739, 0.0341, 0.0019, 0.0455],
  tie: [0.0152, 0.0133, 0, 0, 0, 0, 0.0284, 0],
};
const PLO_FLOP = {
  hands: hands("As Ad Kh Qh", "Jc Tc 9d 8d", "Ks Kc 7h 6h", "Qs Js Td 9h", "Ah 5c 4c 3d", "8s 8c 2h 2d"),
  board: cards("Kd 9s 5h"),
  equity: [0.0867, 0.1217, 0.4467, 0.2817, 0.06, 0.0033],
  tie: [0, 0.13, 0, 0.13, 0, 0],
};

describe("equityExact", () => {
  it("holdem, 8 hands on the flop (528 turn+river)", () => {
    const r = equityExact("nlh", NLH_FLOP.hands, NLH_FLOP.board);
    expect(r.samples).toBe(528);
    expect(r.mode).toBe("exact");
    r.rows.forEach((row, i) => {
      expect(row.equity).toBeCloseTo(NLH_FLOP.equity[i], 3);
      expect(row.win).toBeCloseTo(NLH_FLOP.win[i], 3);
      expect(row.tie).toBeCloseTo(NLH_FLOP.tie[i], 3);
    });
    expect(r.rows.reduce((s, x) => s + x.equity, 0)).toBeCloseTo(1, 9);
  });
  it("PLO4, 6 hands on the flop (300 turn+river)", () => {
    const r = equityExact("plo4", PLO_FLOP.hands, PLO_FLOP.board);
    expect(r.samples).toBe(300);
    r.rows.forEach((row, i) => {
      expect(row.equity).toBeCloseTo(PLO_FLOP.equity[i], 3);
      expect(row.tie).toBeCloseTo(PLO_FLOP.tie[i], 3);
    });
  });
  it("turn: flush + overcards vs a pair is 15 outs of 44", () => {
    const r = equityExact("nlh", hands("Ah Kh", "7c 7d"), cards("2h 5h 9c Td"));
    expect(r.samples).toBe(44);
    expect(r.rows[0].equity).toBeCloseTo(15 / 44, 9);
  });
  it("full board: one board, the winner gets 1", () => {
    const r = equityExact("nlh", hands("Ah Kh", "7c 7d"), cards("2h 5h 9c Td 3h"));
    expect(r.samples).toBe(1);
    expect(r.rows.map((x) => x.equity)).toEqual([1, 0]);
  });
  it("split pot gives each tied hand an equal share", () => {
    const r = equityExact("nlh", hands("2c 3d", "2d 3c"), cards("As Ks Qs Js 9d"));
    expect(r.rows.map((x) => x.equity)).toEqual([0.5, 0.5]);
    expect(r.rows[0].tie).toBe(1);
  });
});

describe("equitySample", () => {
  it("converges to the exact answer (seeded)", () => {
    const t = newTally(NLH_FLOP.hands.length);
    equitySample("nlh", NLH_FLOP.hands, NLH_FLOP.board, 60_000, mulberry32(1), t);
    const r = toResult(t, "sim");
    r.rows.forEach((row, i) => expect(Math.abs(row.equity - NLH_FLOP.equity[i])).toBeLessThan(0.005));
    expect(maxStdErr(r)).toBeLessThan(0.005);
  });
  it("samples accumulate across batches", () => {
    const t = newTally(2);
    equitySample("nlh", hands("As Ad", "Kc Kd"), [], 1000, mulberry32(2), t);
    equitySample("nlh", hands("As Ad", "Kc Kd"), [], 1000, mulberry32(3), t);
    expect(t.total).toBe(2000);
  });
});

describe("planMode", () => {
  it("exact when the work fits, simulation otherwise", () => {
    expect(EXACT_LIMIT).toBe(3_000_000);
    expect(planMode("nlh", 8, 3)).toBe("exact"); // 528 boards
    expect(planMode("nlh", 9, 0)).toBe("exact"); // C(34,5) = 278 256 boards × 9 hands = 2.5M ≤ limit
    expect(planMode("nlh", 2, 0)).toBe("sim"); // C(48,5) = 1 712 304 × 2 = 3.4M > limit: the limit counts hands too
    expect(planMode("plo4", 2, 0)).toBe("sim"); // C(44,5) · 2 · 60 ≫ limit
    expect(planMode("plo5", 9, 3)).toBe("exact"); // 45 + 3 = 48 cards used, C(4,2) = 6 boards × 9 × 100
  });
});

describe("simBatch", () => {
  it("keeps a batch near 1.5M evaluations, never below 500", () => {
    expect(simBatch("nlh", 2)).toBe(535_714);
    expect(simBatch("plo5", 9)).toBe(1666);
    expect(simBatch("nlh", 9)).toBe(119_047);
    expect(simBatch("plo5", 9) * 9 * 100).toBeLessThanOrEqual(1_500_000);
    expect(simBatch("plo5", 1_000)).toBe(500);
  });
});
