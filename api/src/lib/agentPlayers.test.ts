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
  it("normalizes tgChannel (lowercase, no @)", () => {
    expect(parsePlayerBody({ tgChannel: " @Inner_Poker" }, "update")).toEqual({ data: { tgChannel: "inner_poker" } });
  });
  it("normalizes xHandle (link or @ → lowercase handle) and rejects junk", () => {
    expect(parsePlayerBody({ xHandle: "https://x.com/RealKidPoker" }, "update")).toEqual({ data: { xHandle: "realkidpoker" } });
    expect(parsePlayerBody({ xHandle: null }, "update")).toEqual({ data: { xHandle: null } });
    expect(parsePlayerBody({ xHandle: "not a handle" }, "update")).toHaveProperty("error");
  });
  it("rejects a bad region", () => {
    expect(parsePlayerBody({ region: "EU" }, "update")).toEqual({ error: "region must be one of CIS, OTHER" });
  });
  it("accepts channel links, bare logins, @handles and UC ids; blank clears", () => {
    expect(parsePlayerBody({ twitchChannel: " https://twitch.tv/Spraggy ", youtubeChannel: "@Lex" }, "update"))
      .toEqual({ data: { twitchChannel: "https://twitch.tv/Spraggy", youtubeChannel: "@Lex" } });
    expect(parsePlayerBody({ twitchChannel: "spraggy", youtubeChannel: "UCabc" }, "update"))
      .toEqual({ data: { twitchChannel: "spraggy", youtubeChannel: "UCabc" } });
    expect(parsePlayerBody({ twitchChannel: "  ", youtubeChannel: null }, "update"))
      .toEqual({ data: { twitchChannel: null, youtubeChannel: null } });
  });
  it.each([
    ["twitchChannel", "https://youtube.com/@Lex"],
    ["twitchChannel", "twitch.tv/videos/123"],
    ["twitchChannel", "/spraggy page"],
    ["youtubeChannel", "Lex Veldhuis"],
    ["youtubeChannel", "https://youtube.com/watch?v=abc"],
  ])("rejects an unparseable %s %s", (field, value) => {
    expect(parsePlayerBody({ [field]: value }, "update"))
      .toEqual({ error: `${field}: use twitch.tv/<login> | youtube.com/@handle | youtube.com/channel/UC…` });
  });
});

describe("parseResults", () => {
  it("parses a list, defaults source by externalId and leaves unsent fields undefined", () => {
    const r = parseResults([
      { externalId: "hm-1", position: 1, prize: 481000, currency: "usd", date: "2026-11-29", tournamentName: "$25K PLO", seriesName: "Triton" },
      { position: 3, prize: 1000, currency: "EUR", date: "2026-01-02", tournamentName: "Main" },
    ]);
    expect(r).toEqual({
      results: [
        { externalId: "hm-1", source: "HENDONMOB", position: 1, prize: 481000, currency: "USD", date: new Date("2026-11-29"), tournamentName: "$25K PLO", seriesName: "Triton" },
        { externalId: null, source: "MANUAL", position: 3, prize: 1000, currency: "EUR", date: new Date("2026-01-02"), tournamentName: "Main" },
      ],
    });
    const first = (r as { results: Record<string, unknown>[] }).results[0];
    for (const k of ["online", "country", "eventSlug"]) expect(k in first).toBe(false);
  });
  it("rejects a malformed currency code", () => {
    expect(parseResults([{ tournamentName: "X", currency: "US$" }])).toEqual({ error: expect.stringMatching(/^results\[0\]\.currency must be a 3-letter ISO currency code/) });
  });
  it("keeps an explicit eventSlug: null (unlink)", () => {
    const r = parseResults([{ tournamentName: "X", eventSlug: null }]);
    expect("results" in r && r.results[0].eventSlug).toBeNull();
  });
  it("online cannot be null", () => {
    expect(parseResults([{ tournamentName: "X", online: null }])).toEqual({ error: "results[0].online cannot be null" });
  });
  it("accepts online flag", () => {
    const r = parseResults([{ tournamentName: "X", online: true }]);
    expect("results" in r && r.results[0].online).toBe(true);
  });
  it("requires tournamentName", () => {
    expect(parseResults([{ position: 1 }])).toEqual({ error: "results[0].tournamentName is required" });
  });
  it("requires an array", () => {
    expect(parseResults("x")).toEqual({ error: "results must be an array" });
  });
});

describe("manualResultKey", () => {
  it("ignores tournament names and time of day", () => {
    const a = manualResultKey({ date: new Date("2026-11-29T00:00:00Z"), position: 1, prize: 1000.4, online: false });
    const b = manualResultKey({ date: new Date("2026-11-29T18:00:00Z"), position: 1, prize: 999.6, online: false });
    expect(a).toBe(b);
  });
  it("separates online from live", () => {
    const d = new Date("2026-11-29");
    expect(manualResultKey({ date: d, position: 1, prize: 5, online: true })).not.toBe(
      manualResultKey({ date: d, position: 1, prize: 5, online: false }),
    );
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

import { resultWriteData, planResults, chooseFreeSlug, canReuseBySlug, mergeScalars, movePostsWhere, manualResultKey as mrk, type ResultInput as RI } from "./agentPlayers";

const mk = (o: Partial<RI>): RI => ({
  externalId: null, source: "MANUAL", position: 1, prize: null, currency: "USD",
  date: new Date("2026-01-01"), tournamentName: "Main", online: false, seriesName: null, country: null, eventSlug: null, ...o,
});

describe("planResults", () => {
  it("collapses identical manual results", () => {
    expect(planResults([mk({}), mk({})], [], new Set())).toHaveLength(1);
  });
  it("two HM results cannot claim the same manual row", () => {
    const ops = planResults(
      [mk({ externalId: "a", source: "HENDONMOB" }), mk({ externalId: "b", source: "HENDONMOB" })],
      [{ id: "m1", key: mrk(mk({})) }], new Set(),
    );
    expect(ops.map((o) => o.kind)).toEqual(["updateById", "create"]);
  });
  it("duplicate externalIds collapse", () => {
    const ops = planResults([mk({ externalId: "a" }), mk({ externalId: "a", prize: 5 })], [], new Set());
    expect(ops).toHaveLength(1);
    expect(ops[0].result.prize).toBe(5);
  });
  it("same date/place/prize with a differently spelled name collapses", () => {
    expect(planResults([mk({ tournamentName: "A", prize: 100 }), mk({ tournamentName: "B", prize: 100 })], [], new Set())).toHaveLength(1);
  });
  it("adopts an existing row despite a different tournament name", () => {
    const ops = planResults(
      [mk({ externalId: "a", source: "HENDONMOB", tournamentName: "Other spelling", prize: 100 })],
      [{ id: "m1", key: mrk(mk({ tournamentName: "Main", prize: 100 })) }], new Set(),
    );
    expect(ops.map((o) => o.kind)).toEqual(["updateById"]);
  });
  it("online and live rows with the same date/place/prize stay separate", () => {
    expect(planResults([mk({ prize: 5 }), mk({ prize: 5, online: true })], [], new Set())).toHaveLength(2);
  });
  it("known externalId updates", () => {
    expect(planResults([mk({ externalId: "a" })], [], new Set(["a"]))[0].kind).toBe("updateByExternalId");
  });
});

describe("slug choice", () => {
  it("picks next free suffix", () => {
    expect(chooseFreeSlug("ivan", new Set(["ivan", "ivan-2"]))).toBe("ivan-3");
    expect(chooseFreeSlug("ivan", new Set())).toBe("ivan");
  });
  it("reuse only when hm id null or equal", () => {
    expect(canReuseBySlug(null, "1")).toBe(true);
    expect(canReuseBySlug("1", "1")).toBe(true);
    expect(canReuseBySlug("2", "1")).toBe(false);
    expect(canReuseBySlug("2", undefined)).toBe(false);
  });
});

describe("mergeScalars", () => {
  it("prefers keep, falls back to removed", () => {
    const m = mergeScalars({ country: "RU", city: null, titles: 0 }, { country: "US", city: "Minsk", titles: 3, gpiRank: 7 });
    expect(m).toMatchObject({ country: "RU", city: "Minsk", titles: 0, gpiRank: 7, bio: null });
  });
});

describe("movePostsWhere", () => {
  it("filters by channel id and previous owners", () => {
    expect(movePostsWhere("123", { playerId: "p" })).toEqual({ tgChannelId: "123", OR: [{ playerId: "p" }] });
    expect(movePostsWhere("123", {})).toBeNull();
  });
});

describe("resultWriteData", () => {
  const events = new Map([["ept-main", "ev1"]]);
  const base = { externalId: "hm-1", source: "HENDONMOB" as const, tournamentName: "Main" };

  it("create: currency defaults to USD, eventId resolved, online false, prizeUsd computed", () => {
    expect(resultWriteData({ ...base, prize: 1000, eventSlug: "ept-main" }, null, events)).toEqual({
      ...base, prize: 1000, currency: "USD", online: false, eventId: "ev1", prizeUsd: 1000,
    });
    expect(resultWriteData({ ...base }, null, events)).toEqual({ ...base, currency: "USD", online: false, eventId: null, prizeUsd: null });
  });

  it("update without eventSlug/currency/seriesName/country leaves them untouched", () => {
    const d = resultWriteData({ ...base, position: 2 }, { prize: 1000, currency: "EUR" }, events);
    expect(d).toEqual({ ...base, position: 2 });
    for (const k of ["eventId", "currency", "seriesName", "country", "prizeUsd", "online"]) expect(k in d).toBe(false);
  });

  it("update with a new prize recomputes prizeUsd in the stored currency", () => {
    expect(resultWriteData({ ...base, prize: 860 }, { prize: 1, currency: "EUR" }, events)).toEqual({ ...base, prize: 860, prizeUsd: 1000 });
  });

  it("update with a new currency recomputes prizeUsd from the stored prize", () => {
    expect(resultWriteData({ ...base, currency: "USD" }, { prize: 500, currency: "EUR" }, events)).toEqual({ ...base, currency: "USD", prizeUsd: 500 });
  });

  it("update: explicit eventSlug links, explicit null unlinks", () => {
    expect(resultWriteData({ ...base, eventSlug: "ept-main" }, { prize: null, currency: "USD" }, events)).toEqual({ ...base, eventId: "ev1" });
    expect(resultWriteData({ ...base, eventSlug: null }, { prize: null, currency: "USD" }, events)).toEqual({ ...base, eventId: null });
  });
});
