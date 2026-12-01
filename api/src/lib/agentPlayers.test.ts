// api/src/lib/agentPlayers.test.ts
import { describe, it, expect } from "vitest";
import { parsePlayerBody, parseResults, manualResultKey, mergeAliases } from "./agentPlayers";

describe("parsePlayerBody", () => {
  it("requires nameEn on create", () => {
    expect(parsePlayerBody({ nameRu: "Никита" }, "create")).toEqual({ error: "nameEn is required" });
  });
  it("accepts the full field set", () => {
    const r = parsePlayerBody(
      { nameEn: "Nikita Kuznetsov", aliases: ["Иннер"], region: "CIS", isActive: true, gpiRank: 86, tgChannel: "inner", hendonmobId: "556446" },
      "create",
    );
    expect(r).toEqual({
      data: { nameEn: "Nikita Kuznetsov", aliases: ["Иннер"], region: "CIS", isActive: true, gpiRank: 86, tgChannel: "inner", hendonmobId: "556446" },
    });
  });
  it("rejects a bad region", () => {
    expect(parsePlayerBody({ region: "EU" }, "update")).toEqual({ error: "region must be one of CIS, OTHER" });
  });
});

describe("parseResults", () => {
  it("parses a list and defaults source by externalId", () => {
    const r = parseResults([
      { externalId: "hm-1", position: 1, prize: 481000, currency: "USD", date: "2026-11-29", tournamentName: "$25K PLO", seriesName: "Triton" },
      { position: 3, prize: 1000, currency: "EUR", date: "2026-01-02", tournamentName: "Main" },
    ]);
    expect(r).toEqual({
      results: [
        { externalId: "hm-1", source: "HENDONMOB", position: 1, prize: 481000, currency: "USD", date: new Date("2026-11-29"), tournamentName: "$25K PLO", seriesName: "Triton", country: null, eventSlug: null },
        { externalId: null, source: "MANUAL", position: 3, prize: 1000, currency: "EUR", date: new Date("2026-01-02"), tournamentName: "Main", seriesName: null, country: null, eventSlug: null },
      ],
    });
  });
  it("requires tournamentName", () => {
    expect(parseResults([{ position: 1 }])).toEqual({ error: "results[0].tournamentName is required" });
  });
  it("requires an array", () => {
    expect(parseResults("x")).toEqual({ error: "results must be an array" });
  });
});

describe("manualResultKey", () => {
  it("matches the same result regardless of case and spacing", () => {
    const a = manualResultKey({ date: new Date("2026-11-29T00:00:00Z"), tournamentName: "  $25K  PLO ", position: 1 });
    const b = manualResultKey({ date: new Date("2026-11-29T18:00:00Z"), tournamentName: "$25k plo", position: 1 });
    expect(a).toBe(b);
  });
});

describe("mergeAliases", () => {
  it("unions aliases and adds the removed player's names, without the kept player's own names", () => {
    expect(
      mergeAliases(
        { nameEn: "Nikita Kuznetsov", nameRu: "Никита Кузнецов", aliases: ["Иннер"] },
        { nameEn: "N. Kuznetsov", nameRu: "Никита Кузнецов", aliases: ["inner", "Иннер"] },
      ),
    ).toEqual(["Иннер", "inner", "N. Kuznetsov"]);
  });
});
