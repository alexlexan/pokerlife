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
});
