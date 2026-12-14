import { describe, it, expect } from "vitest";
import { checkinHistoryUpdates, predictionUpdates, type PastStake, type Pools } from "./history";

const m = (status: PastStake["market"]["status"], winnerId: string | null, resolvedAt: string | null, festivalId: string | null = null) =>
  ({ status, winnerId, resolvedAt: resolvedAt ? new Date(resolvedAt) : null, festivalId });
const st = (marketId: string, outcomeId: string, amount: number, market: PastStake["market"], createdAt = "2026-12-01T10:00:00Z"): PastStake =>
  ({ marketId, outcomeId, amount, createdAt: new Date(createdAt), market });
const pools = (rows: [string, string, number][]): Pools => {
  const p: Pools = new Map();
  for (const [mk, o, n] of rows) p.set(mk, new Map([...(p.get(mk) ?? []), [o, n]]));
  return p;
};
const NOW = new Date("2026-12-13T10:00:00Z");
const get = (ups: ReturnType<typeof predictionUpdates>, key: string) => ups.find((u) => u.key === key);

describe("predictionUpdates", () => {
  it("nothing without stakes", () => {
    expect(predictionUpdates([], new Map(), new Map(), NOW)).toEqual([]);
  });
  it("wins, the best run in settlement order, specials; refunds and hedges handled", () => {
    const stakes = [
      st("m1", "a", 600, m("RESOLVED", "a", "2026-12-02T00:00:00Z")),         // win, big, share 600/700
      st("m2", "a", 10, m("RESOLVED", "a", "2026-12-03T00:00:00Z")),          // win, share 10/300 < 5%
      st("m3", "a", 10, m("RESOLVED", "b", "2026-12-04T00:00:00Z")),          // refund: nobody on b → skipped
      st("m4", "a", 10, m("RESOLVED", "a", "2026-12-05T00:00:00Z")),          // hedge → loss
      st("m4", "b", 10, m("RESOLVED", "a", "2026-12-05T00:00:00Z")),
      st("m5", "a", 10, m("RESOLVED", "a", "2026-12-06T00:00:00Z")),          // win, run 1 again
      st("m6", "a", 10, m("VOID", null, "2026-12-07T00:00:00Z")),             // void → skipped
    ];
    const p = pools([["m1", "a", 600], ["m1", "b", 100], ["m2", "a", 10], ["m2", "b", 290], ["m3", "a", 10],
      ["m4", "a", 10], ["m4", "b", 10], ["m5", "a", 10], ["m5", "b", 10], ["m6", "a", 10]]);
    const ups = predictionUpdates(stakes, p, new Map(), NOW);
    expect(get(ups, "first-stake")).toEqual({ key: "first-stake", set: 1 });
    expect(get(ups, "bullseye")).toEqual({ key: "bullseye", set: 3 });
    expect(get(ups, "sniper")).toEqual({ key: "sniper", set: 2, current: 1 });
    expect(get(ups, "big-stake")).toEqual({ key: "big-stake", set: 1 });
    expect(get(ups, "against-crowd")).toEqual({ key: "against-crowd", set: 1 });
    expect(get(ups, "run-good")).toEqual({ key: "run-good", set: 1 });
  });
  it("a market counts only with 10+ points staked on it in total: below that it neither counts nor breaks the run", () => {
    const stakes = [
      st("m1", "a", 10, m("RESOLVED", "a", "2026-12-02T00:00:00Z")),         // win
      st("m2", "b", 9, m("RESOLVED", "a", "2026-12-03T00:00:00Z")),          // a 9-point loss: not counted, the run stays
      st("m3", "a", 5, m("RESOLVED", "a", "2026-12-04T00:00:00Z")),          // 5 + 5 = 10: counts, run 2
      st("m3", "a", 5, m("RESOLVED", "a", "2026-12-04T00:00:00Z")),
      st("m4", "a", 3, m("RESOLVED", "a", "2026-12-05T00:00:00Z")),          // 3 on a 1% winner: no «Ран гуд»
    ];
    const p = pools([["m1", "a", 10], ["m1", "b", 10], ["m2", "a", 10], ["m2", "b", 9], ["m3", "a", 10], ["m3", "b", 10],
      ["m4", "a", 3], ["m4", "b", 300]]);
    const ups = predictionUpdates(stakes, p, new Map(), NOW);
    expect(get(ups, "bullseye")).toEqual({ key: "bullseye", set: 2 });
    expect(get(ups, "sniper")).toEqual({ key: "sniper", set: 2, current: 2 });
    expect(get(ups, "run-good")).toEqual({ key: "run-good", set: 0 });
    expect(get(ups, "against-crowd")).toEqual({ key: "against-crowd", set: 0 });
  });
  it("only small stakes: no «Первый прогноз», festivals and seasons don't count them", () => {
    const f = (id: string, fest: string, amount: number) => st(id, "a", amount, m("OPEN", null, null, fest));
    const small = predictionUpdates([f("m1", "F1", 9), f("m2", "F1", 9)], new Map(), new Map([["F1", 2]]), NOW);
    expect(get(small, "first-stake")).toEqual({ key: "first-stake", set: 0 });
    expect(get(small, "whole-festival")).toEqual({ key: "whole-festival", set: 0 });
    expect(small.filter((u) => u.key === "whole-season")).toEqual([{ key: "whole-season", set: 0, period: 2026 }]);
    const mixed = predictionUpdates([f("m1", "F1", 10), f("m2", "F1", 9), f("m3", "F2", 4)], new Map(), new Map([["F1", 2]]), NOW);
    expect(get(mixed, "first-stake")).toEqual({ key: "first-stake", set: 1 });
    expect(get(mixed, "whole-festival")).toEqual({ key: "whole-festival", set: 0 }); // m2 is below 10
    expect(mixed.filter((u) => u.key === "whole-season")).toEqual([{ key: "whole-season", set: 1, period: 2026 }]); // F2 only 4
  });
  it("season: a festival counts in the year of the stake where the market's total reached 10 (as live), not of earlier ones", () => {
    const f = (id: string, fest: string, amount: number, at: string) => st(id, "a", amount, m("OPEN", null, null, fest), at);
    const stakes = [f("m1", "F1", 5, "2026-12-20T00:00:00Z"), f("m1", "F1", 5, "2027-01-05T00:00:00Z")];
    expect(predictionUpdates(stakes, new Map(), new Map(), new Date("2027-02-01T00:00:00Z")).filter((u) => u.key === "whole-season"))
      .toEqual([{ key: "whole-season", set: 1, period: 2027 }]);
    expect(predictionUpdates(stakes, new Map(), new Map(), NOW).filter((u) => u.key === "whole-season"))
      .toEqual([{ key: "whole-season", set: 1, period: 2027 }, { key: "whole-season", set: 0, period: 2026 }]);
  });
  it("whole festival needs every counted market of a festival with 2+; season = UTC calendar year", () => {
    const f = (id: string, fest: string, at: string) => st(id, "a", 10, m("OPEN", null, null, fest), at);
    const stakes = [
      f("m1", "F1", "2026-03-01T00:00:00Z"), f("m2", "F1", "2026-03-02T00:00:00Z"),
      f("m3", "F2", "2026-04-01T00:00:00Z"), f("m4", "F3", "2026-05-01T00:00:00Z"),
      f("m5", "F4", "2026-06-01T00:00:00Z"), f("m6", "F5", "2027-01-01T00:00:00Z"), f("m7", "F6", "2026-12-31T23:59:59Z"), // Jan 1 2027 vs Dec 31 2026
    ];
    const ups = predictionUpdates(stakes, new Map(), new Map([["F1", 2], ["F2", 3], ["F3", 1]]), NOW);
    expect(get(ups, "whole-festival")).toEqual({ key: "whole-festival", set: 1 });
    expect(ups.filter((u) => u.key === "whole-season")).toEqual([{ key: "whole-season", set: 5, period: 2026 }]);
  });
  it("season: a past year's 5 earns the tier, then progress is this season's count", () => {
    const f = (id: string, fest: string, at: string) => st(id, "a", 10, m("OPEN", null, null, fest), at);
    const stakes = [
      ...["F1", "F2", "F3", "F4", "F5"].map((x, i) => f(`a${i}`, x, "2025-05-01T00:00:00Z")),
      f("b1", "F6", "2026-02-01T00:00:00Z"),
    ];
    expect(predictionUpdates(stakes, new Map(), new Map(), NOW).filter((u) => u.key === "whole-season")).toEqual([
      { key: "whole-season", set: 5, period: 2025 }, { key: "whole-season", set: 1, period: 2026 },
    ]);
    // nothing staked this season: progress 0 for it
    expect(predictionUpdates(stakes.slice(0, 5), new Map(), new Map(), NOW).filter((u) => u.key === "whole-season")).toEqual([
      { key: "whole-season", set: 5, period: 2025 }, { key: "whole-season", set: 0, period: 2026 },
    ]);
  });
});

describe("checkinHistoryUpdates", () => {
  it("best run, current run and mornings", () => {
    const e = (day: string, at: string) => ({ key: `checkin:u1:${day}`, createdAt: new Date(at) });
    expect(checkinHistoryUpdates([
      e("2026-12-01", "2026-12-01T04:00:00Z"), e("2026-12-02", "2026-12-02T10:00:00Z"), e("2026-12-03", "2026-12-03T03:00:00Z"),
      e("2026-12-05", "2026-12-05T12:00:00Z"), e("2026-12-06", "2026-12-06T12:00:00Z"),
    ])).toEqual([{ key: "regular", set: 3, current: 2 }, { key: "early-bird", set: 2 }]);
    expect(checkinHistoryUpdates([])).toEqual([]);
  });
  it("early mornings: bonuses before 08:00 UTC, one per UTC date", () => {
    const e = (day: string, at: string) => ({ key: `checkin:u1:${day}`, createdAt: new Date(at) });
    expect(checkinHistoryUpdates([
      e("2026-12-12", "2026-12-12T23:30:00Z"), e("2026-12-13", "2026-12-13T07:59:59Z"), e("2026-12-14", "2026-12-14T08:00:00Z"),
    ])).toEqual([{ key: "regular", set: 3, current: 3 }, { key: "early-bird", set: 1 }]);
  });
});
