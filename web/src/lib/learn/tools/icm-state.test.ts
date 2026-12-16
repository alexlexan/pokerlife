// web/src/lib/learn/tools/icm-state.test.ts
import { describe, expect, it } from "vitest";
import { PRESETS, icmView, parseAmount, splitPaste } from "./icm-state";

describe("amounts", () => {
  it("parses with spaces, NBSP, $ and thousands commas", () => {
    expect(parseAmount("182 400")).toBe(182400);
    expect(parseAmount("$182,400")).toBe(182400);
    expect(parseAmount("16 700")).toBe(16700);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });
  it("drops a decimal fraction instead of inflating", () => {
    expect(parseAmount("182400.00")).toBe(182400);
    expect(parseAmount("1.5")).toBe(1);
    expect(parseAmount("182,400")).toBe(182400);
    expect(parseAmount("$182,400.50")).toBe(182400);
    expect(parseAmount("1250,50")).toBe(1250);
  });
  it("rejects absurdly long numbers", () => {
    expect(parseAmount("1".repeat(12))).toBe(111111111111);
    expect(parseAmount("1".repeat(13))).toBeNull();
  });
  it("strips a leading place token and splits plain space-separated numbers", () => {
    expect(splitPaste("1 $182,400\n2 $118,300")).toEqual([182400, 118300]);
    expect(splitPaste("1st 182,400")).toEqual([182400]);
    expect(splitPaste("1. 182400\n2) 118300")).toEqual([182400, 118300]);
    expect(splitPaste("5000 3000 2000")).toEqual([5000, 3000, 2000]);
    expect(splitPaste("182 400")).toEqual([182400]);
    expect(splitPaste("10 000")).toEqual([10000]);
    expect(splitPaste("1 182 400")).toEqual([1182400]);
    expect(splitPaste("1 182 400\n2 118 300\n3 84 100")).toEqual([182400, 118300, 84100]);
    expect(splitPaste("10 000\n5 000")).toEqual([10000, 5000]);
  });
  it("splits comma-only lists and keeps zeros", () => {
    expect(splitPaste("5000,3000,2000")).toEqual([5000, 3000, 2000]);
    expect(splitPaste("182,400")).toEqual([182400]);
    expect(splitPaste("1,234,567")).toEqual([1234567]);
    expect(splitPaste("100, 0, 50")).toEqual([100, 0, 50]);
  });
  it("splits a pasted list", () => {
    expect(splitPaste("182 400\n118 300\n84 100")).toEqual([182400, 118300, 84100]);
    expect(splitPaste("$182,400 $118,300")).toEqual([182400, 118300]);
    expect(splitPaste("182400; 118300\t84100")).toEqual([182400, 118300, 84100]);
    expect(splitPaste("182400, 118300")).toEqual([182400, 118300]);
  });
});

describe("icmView", () => {
  it("final table preset: 9 players, pool, leader", () => {
    const v = icmView(PRESETS.final);
    if ("error" in v) throw new Error("expected rows");
    expect(v.rows).toHaveLength(9);
    expect(v.pool).toBe(589400);
    expect(Math.round(v.rows[0].icm)).toBe(100773);
    expect(Math.round(v.rows[0].diff)).toBe(-22409);
    expect(v.leader).toBe(0);
  });
  it("3 players on a 9-paid table use places 1–3, the rest are marked ignored", () => {
    const v = icmView({ ...PRESETS.final, players: PRESETS.final.players.slice(0, 3) });
    if ("error" in v) throw new Error("expected rows");
    expect(v.pool).toBe(182400 + 118300 + 84100);
    expect(v.ignored).toEqual([3, 4, 5, 6, 7, 8]);
  });
  it("empty and zero stacks are skipped; fewer than two players is an error", () => {
    const players = [{ name: "", stack: "1000" }, { name: "", stack: "" }, { name: "", stack: "0" }];
    expect(icmView({ players, payouts: ["100"] })).toEqual({ error: "need-players", pool: 100, rising: [] });
  });
  it("rising compares with the last non-zero payout above, skipping gaps", () => {
    const v = icmView({ players: PRESETS.bubble.players, payouts: ["5000", "", "3000"] });
    if ("error" in v) throw new Error("expected rows");
    expect(v.rising).toEqual([]);
  });
  it("flags payouts that grow down the list", () => {
    const v = icmView({ players: PRESETS.bubble.players, payouts: ["3000", "5000", "2000"] });
    if ("error" in v) throw new Error("expected rows");
    expect(v.rising).toEqual([1]);
  });
  it("still flags rising payouts and sums the pool with fewer than two stacks", () => {
    const v = icmView({ players: PRESETS.blank.players, payouts: ["3000", "5000", "2000"] });
    expect(v).toEqual({ error: "need-players", pool: 10000, rising: [1] });
  });
});
