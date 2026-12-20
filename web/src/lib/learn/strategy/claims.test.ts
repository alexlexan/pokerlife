// web/src/lib/learn/strategy/claims.test.ts — checkClaim passes true facts and fails wrong ones.
import { describe, expect, it } from "vitest";
import { checkClaim } from "./claims";

describe("checkClaim", () => {
  it("chart: K9o folds from CO, raises from BTN at 100bb (charts.json)", () => {
    expect(checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "CO" }, hand: "K9o", action: "fold" }).ok).toBe(true);
    expect(checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "BTN" }, hand: "K9o", action: "raise" }).ok).toBe(true);
    const bad = checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "CO" }, hand: "K9o", action: "raise" });
    expect(bad).toEqual({ ok: false, actual: "fold" });
  });
  it("outs: flush draw 9 outs", () => {
    expect(checkClaim({ kind: "outs", outs: 9, from: "flop", to: "next", pct: 19 }).ok).toBe(true); // 19.1
    expect(checkClaim({ kind: "outs", outs: 9, from: "turn", to: "next", pct: 20 }).ok).toBe(true); // 19.6
    expect(checkClaim({ kind: "outs", outs: 9, from: "flop", to: "river", pct: 35 }).ok).toBe(true); // 35.0
    expect(checkClaim({ kind: "outs", outs: 9, from: "turn", to: "next", pct: 19 }).ok).toBe(false);
  });
  it("combos: AA 1 in 221, any pair 1 in 17", () => {
    expect(checkClaim({ kind: "combos", hand: "AA", oneIn: 221 }).ok).toBe(true);
    expect(checkClaim({ kind: "combos", hand: "pair", oneIn: 17 }).ok).toBe(true);
    expect(checkClaim({ kind: "combos", hand: "AKs", oneIn: 332 }).ok).toBe(true);
  });
  it("equity: AK suited vs queens on K♥ T♠ 4♠", () => {
    expect(checkClaim({ kind: "equity", hands: ["As Ks", "Qh Qd"], board: "Kh Ts 4s", pct: [94, 6] }).ok).toBe(true);
  });
  it("icm: equal stacks share equally", () => {
    expect(checkClaim({ kind: "icm", stacks: [100, 100], payouts: [70, 30], equity: [50, 50] }).ok).toBe(true);
  });
  it("rejects wrong facts", () => {
    expect(checkClaim({ kind: "combos", hand: "AA", oneIn: 220 }).ok).toBe(false);
    expect(checkClaim({ kind: "combos", hand: "AKx", oneIn: 100 }).ok).toBe(false);
    expect(checkClaim({ kind: "equity", hands: ["As Ks", "Qh Qd"], board: "Kh Ts 4s", pct: [90, 10] }).ok).toBe(false);
    expect(checkClaim({ kind: "icm", stacks: [50, 30, 20], payouts: [50, 30, 20], equity: [40, 32, 28] }).ok).toBe(false);
  });
  it("icm: unequal stacks (Malmuth-Harville)", () => {
    expect(checkClaim({ kind: "icm", stacks: [50, 30, 20], payouts: [50, 30, 20], equity: [38.39, 32.75, 28.86] }).ok).toBe(true);
  });
  it("chart: bad hand and missing chart", () => {
    expect(checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "CO" }, hand: "XYZ", action: "fold" })).toEqual({ ok: false, actual: "bad hand XYZ" });
    expect(checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "BB" }, hand: "AA", action: "raise" })).toEqual({ ok: false, actual: "no chart" });
  });
  it("chart: a mixed hand can't be claimed (SB 100bb, 55 = 25% raise / 75% limp)", () => {
    const r = checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "SB" }, hand: "55", action: "limp" });
    expect(r.ok).toBe(false);
    expect(r.actual).toMatch(/^mix /);
  });
  it("equity: duplicate card", () => {
    expect(checkClaim({ kind: "equity", hands: ["As Ks", "As Qd"], board: "Kh Ts 4s", pct: [50, 50] })).toEqual({ ok: false, actual: "duplicate card" });
    expect(checkClaim({ kind: "equity", hands: ["As Ks", "Qh Qd"], board: "Kh Ks 4s", pct: [50, 50] })).toEqual({ ok: false, actual: "duplicate card" });
  });
});
