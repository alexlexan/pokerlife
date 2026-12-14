import { describe, it, expect } from "vitest";
import type { Player, PlayerResult } from "@/types/api";
import { rankByEarnings, earningsByYear, finalTables, bestResult } from "./stats";

const player = (o: Partial<Player>): Player => ({
  id: "p", slug: "p", nameEn: "P", nameRu: null, country: null, flagEmoji: null, photoUrl: null,
  totalLive: null, totalEarnings: null, rank: null, ...o,
});
const result = (o: Partial<PlayerResult>): PlayerResult => ({
  id: "r", playerId: "p", eventId: null, position: null, prize: null, currency: "USD", prizeUsd: o.prize ?? null, date: null,
  country: null, tournamentName: null, seriesName: null, online: false, externalId: null, source: "MANUAL",
  createdAt: "2026-01-01T00:00:00.000Z", ...o,
});

describe("rankByEarnings", () => {
  it("sorts by totalEarnings (live + online) desc, nulls last, without mutating input", () => {
    const input = [player({ slug: "a", totalLive: 50, totalEarnings: 10 }), player({ slug: "b" }), player({ slug: "c", totalLive: 1, totalEarnings: 30 })];
    expect(rankByEarnings(input).map((p) => p.slug)).toEqual(["c", "a", "b"]);
    expect(input[0].slug).toBe("a");
  });
});

describe("results", () => {
  const rs = [
    result({ id: "a", date: "2024-05-01", prize: 100, position: 12 }),
    result({ id: "b", date: "2026-11-12", prize: 1000, position: 1 }),
    result({ id: "c", date: "2026-02-01", prize: 50, position: 9 }),
    result({ id: "d", date: null, prize: 999 }),
  ];
  const online = [...rs, result({ id: "o", date: "2026-11-20", prize: 99999, position: 1, online: true })];
  it("ignores online results in stats", () => {
    expect(earningsByYear(online)).toEqual(earningsByYear(rs));
    expect(finalTables(online)).toBe(finalTables(rs));
    expect(bestResult(online)?.id).toBe("b");
    expect(bestResult([online[4]])).toBeNull();
  });
  it("earningsByYear sums prizes per year ascending and skips undated", () => {
    expect(earningsByYear(rs)).toEqual([{ year: 2024, total: 100 }, { year: 2026, total: 1050 }]);
  });
  it("finalTables counts positions 1..9", () => {
    expect(finalTables(rs)).toBe(2);
  });
  it("bestResult returns the largest prize", () => {
    expect(bestResult(rs)?.id).toBe("b");
    expect(bestResult([])).toBeNull();
  });
  it("compares and sums prizes in USD (prizeUsd), never raw amounts in mixed currencies", () => {
    const mixed = [
      result({ id: "rub", date: "2026-03-01", prize: 400000, currency: "RUB", prizeUsd: 5000 }),
      result({ id: "usd", date: "2026-04-01", prize: 10000, currency: "USD", prizeUsd: 10000 }),
    ];
    expect(earningsByYear(mixed)).toEqual([{ year: 2026, total: 15000 }]);
    expect(bestResult(mixed)?.id).toBe("usd");
  });
});
