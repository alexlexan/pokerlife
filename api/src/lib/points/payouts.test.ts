// api/src/lib/points/payouts.test.ts
import { describe, it, expect } from "vitest";
import { computePayouts } from "./payouts";

const s = (id: string, outcomeId: string, amount: number) => ({ id, outcomeId, amount });

describe("computePayouts", () => {
  it("winners split the whole pool in proportion to their stakes", () => {
    const r = computePayouts([s("a", "yes", 30), s("b", "yes", 10), s("c", "no", 60)], "yes");
    expect(r).toEqual({ payouts: { a: 75, b: 25, c: 0 }, refund: false, burned: 0 });
  });
  it("rounds each payout down; the remainder burns", () => {
    const r = computePayouts([s("a", "yes", 1), s("b", "yes", 1), s("c", "yes", 1), s("d", "no", 1)], "yes");
    expect(r.payouts).toEqual({ a: 1, b: 1, c: 1, d: 0 });
    expect(r.burned).toBe(1);
  });
  it("a single winner takes the pool", () => {
    expect(computePayouts([s("a", "x", 5), s("b", "y", 95)], "x").payouts).toEqual({ a: 100, b: 0 });
  });
  it("nobody on the winner → everyone gets their stake back", () => {
    const r = computePayouts([s("a", "x", 5), s("b", "y", 7)], "z");
    expect(r).toEqual({ payouts: { a: 5, b: 7 }, refund: true, burned: 0 });
  });
  it("void (winner null) → refund", () => {
    expect(computePayouts([s("a", "x", 5)], null)).toEqual({ payouts: { a: 5 }, refund: true, burned: 0 });
  });
  it("no stakes → nothing to pay", () => {
    expect(computePayouts([], "x")).toEqual({ payouts: {}, refund: true, burned: 0 });
  });
});
