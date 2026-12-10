import { describe, it, expect } from "vitest";
import { monthRangeUTC, joinMonthLeaders, sumPrizesByPlayer, festivalTotals, festivalGuaranteeUsd, pickFields } from "./aggregates";

describe("monthRangeUTC", () => {
  const iso = (r: { gte: Date; lt: Date; month: string }) => [r.gte.toISOString(), r.lt.toISOString(), r.month];
  it("bounds the current UTC month", () =>
    expect(iso(monthRangeUTC(new Date("2026-11-30T23:59:00Z")))).toEqual([
      "2026-11-01T00:00:00.000Z", "2026-12-01T00:00:00.000Z", "2026-11",
    ]));
  it("goes back a month, across the year boundary", () => {
    expect(iso(monthRangeUTC(new Date("2026-12-02T10:00:00Z"), -1))).toEqual([
      "2026-11-01T00:00:00.000Z", "2026-12-01T00:00:00.000Z", "2026-11",
    ]);
    expect(iso(monthRangeUTC(new Date("2027-01-15T00:00:00Z"), -1))).toEqual([
      "2026-12-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z", "2026-12",
    ]);
  });
});

describe("joinMonthLeaders", () => {
  it("keeps the order of the sums, attaches monthEarnings and skips missing players", () => {
    const sums = [
      { playerId: "b", _sum: { prizeUsd: 500 } },
      { playerId: "gone", _sum: { prizeUsd: 300 } },
      { playerId: "a", _sum: { prizeUsd: null } },
    ];
    const players = [{ id: "a", slug: "a" }, { id: "b", slug: "b" }];
    expect(joinMonthLeaders(sums, players)).toEqual([
      { id: "b", slug: "b", monthEarnings: 500, monthCashes: 0, monthBest: null },
      { id: "a", slug: "a", monthEarnings: 0, monthCashes: 0, monthBest: null },
    ]);
  });
  it("counts cashes and keeps each player's first (biggest) cash as monthBest", () => {
    const sums = [{ playerId: "a", _sum: { prizeUsd: 700 }, _count: { _all: 3 } }];
    const cashes = [
      { playerId: "b", tournamentName: "X", seriesName: null, position: 2, prizeUsd: 900 },
      { playerId: "a", tournamentName: null, seriesName: "Triton", position: 1, prizeUsd: 500 },
      { playerId: "a", tournamentName: "Side", seriesName: "Triton", position: 5, prizeUsd: 200 },
    ];
    expect(joinMonthLeaders(sums, [{ id: "a" }], cashes)).toEqual([
      { id: "a", monthEarnings: 700, monthCashes: 3, monthBest: { tournament: "Triton", seriesName: "Triton", position: 1, prizeUsd: 500 } },
    ]);
  });
  it("returns an empty list when nobody cashed", () => expect(joinMonthLeaders([], [{ id: "a" }])).toEqual([]));
});

describe("sumPrizesByPlayer", () => {
  it("sums USD prizes per player and treats null as zero", () => {
    const totals = sumPrizesByPlayer([
      { playerId: "a", prizeUsd: 100 },
      { playerId: "b", prizeUsd: null },
      { playerId: "a", prizeUsd: 50 },
    ]);
    expect(totals.get("a")).toBe(150);
    expect(totals.get("b")).toBe(0);
    expect(totals.get("c")).toBeUndefined();
  });
  it("sums prizeUsd, never the raw prizes in mixed currencies", () => {
    const totals = sumPrizesByPlayer([
      { playerId: "a", prize: 100, currency: "EUR", prizeUsd: 108 },
      { playerId: "a", prize: 100, currency: "USD", prizeUsd: 100 },
    ]);
    expect(totals.get("a")).toBe(208);
  });
});

describe("festivalTotals", () => {
  it("sums prize pools and entries of known events", () => {
    expect(festivalTotals([{ prizePool: 1000, entries: 10 }, { prizePool: 500, entries: null }])).toEqual({ prizePool: 1500, entries: 10 });
  });
  it("sums prize pools in USD: stored prizePoolUsd first, else converted from the event currency", () => {
    expect(festivalTotals([
      { prizePool: 1000, prizePoolUsd: 1080, currency: "EUR", entries: 1 },
      { prizePool: 500, currency: "USD", entries: 1 },
    ])).toEqual({ prizePool: 1580, entries: 2 });
  });
  it("leaves out pools in an unknown currency instead of adding them as dollars", () => {
    expect(festivalTotals([
      { prizePool: 1000, currency: "XYZ", entries: 1 },
      { prizePool: 500, currency: "USD", entries: 1 },
    ])).toEqual({ prizePool: 500, entries: 2 });
  });
  it("returns nulls when no event has the value", () => {
    expect(festivalTotals([{ prizePool: null, entries: null }])).toEqual({ prizePool: null, entries: null });
    expect(festivalTotals([])).toEqual({ prizePool: null, entries: null });
  });
});

describe("pickFields", () => {
  const spec = { city: "string", titles: "int", guarantee: "number" } as const;
  it("keeps provided whitelisted fields, including explicit null", () => {
    expect(pickFields({ city: "Moscow", titles: null, hack: 1, guarantee: undefined }, spec)).toEqual({
      data: { city: "Moscow", titles: null },
    });
  });
  it("rejects wrong types", () => {
    expect(pickFields({ city: 5 }, spec)).toEqual({ error: "city must be a string" });
    expect(pickFields({ guarantee: "1M" }, spec)).toEqual({ error: "guarantee must be a number" });
  });
  it("requires non-negative integers for int fields", () => {
    expect(pickFields({ titles: 1.5 }, spec)).toEqual({ error: "titles must be a non-negative integer" });
    expect(pickFields({ titles: -1 }, spec)).toEqual({ error: "titles must be a non-negative integer" });
    expect(pickFields({ titles: 2 }, spec)).toEqual({ data: { titles: 2 } });
  });
});

describe("festivalGuaranteeUsd", () => {
  it("converts the festival guarantee", () => {
    expect(festivalGuaranteeUsd({ guarantee: 20_000_000, guaranteeCurrency: "RUB", events: [] })).toBe(250_000);
    expect(festivalGuaranteeUsd({ guarantee: 5_000_000, guaranteeCurrency: null, events: [] })).toBe(5_000_000);
  });
  it("falls back to the biggest event guarantee", () => {
    expect(festivalGuaranteeUsd({
      guarantee: null, guaranteeCurrency: null,
      events: [{ guarantee: 1_000_000, currency: "USD" }, { guarantee: 2_150_000, currency: "EUR" }, { guarantee: null }],
    })).toBe(2_500_000);
  });
  it("is null when nothing is known or the currency is unknown", () => {
    expect(festivalGuaranteeUsd({ guarantee: null, guaranteeCurrency: null, events: [] })).toBeNull();
    expect(festivalGuaranteeUsd({ guarantee: 100, guaranteeCurrency: "XXX", events: [] })).toBeNull();
  });
});
