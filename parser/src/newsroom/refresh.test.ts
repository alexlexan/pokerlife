// parser/src/newsroom/refresh.test.ts
import { describe, it, expect } from "vitest";
import { refreshQueue, parseRefreshed, isHmRefresh, markRefreshed } from "./refresh";

const p = (slug: string, extra: Record<string, unknown> = {}) => ({ slug, nameEn: slug, hendonmobId: `hm-${slug}`, isActive: true, ...extra });

describe("refreshQueue (data-desk step 5 budget)", () => {
  const index = [p("a"), p("b"), p("c"), p("d", { isActive: false }), p("e", { hendonmobId: null }), p("f")];
  const refreshed = { a: "2026-12-01T00:00:00.000Z", b: "2026-11-20T00:00:00.000Z", c: "2026-11-25T00:00:00.000Z" };

  it("active players with a Hendon Mob id, never refreshed first, then the longest ago, capped", () => {
    expect(refreshQueue(index, refreshed, { limit: 3 }).map((x) => x.slug)).toEqual(["f", "b", "c"]);
  });
  it("includes inactive players with --all (Mondays)", () => {
    expect(refreshQueue(index, refreshed, { limit: 10, includeInactive: true }).map((x) => x.slug)).toEqual(["d", "f", "b", "c", "a"]);
  });
  it("says when each was refreshed", () => {
    expect(refreshQueue(index, refreshed, { limit: 1 })[0]).toEqual({ slug: "f", nameEn: "f", hendonmobId: "hm-f", isActive: true, refreshedAt: null });
  });
});

describe("refreshed map", () => {
  it("parses JSON, garbage → empty", () => {
    expect(parseRefreshed('{"a":"2026-12-01T00:00:00.000Z"}')).toEqual({ a: "2026-12-01T00:00:00.000Z" });
    expect(parseRefreshed(null)).toEqual({});
    expect(parseRefreshed("[1]")).toEqual({});
    expect(parseRefreshed('{"a":5,"b":"2026-12-01T00:00:00.000Z"}')).toEqual({ b: "2026-12-01T00:00:00.000Z" });
  });
  it("marks a slug and drops slugs no longer in the index", () => {
    expect(markRefreshed({ a: "x", gone: "y" }, "b", new Date("2026-12-02T00:00:00Z"), ["a", "b"])).toEqual({ a: "x", b: "2026-12-02T00:00:00.000Z" });
  });
});

describe("isHmRefresh", () => {
  it("is a players update/upsert that carries Hendon Mob summary fields", () => {
    expect(isHmRefresh("players update", { totalLive: 1, bestCash: 2 })).toBe(true);
    expect(isHmRefresh("players update", { hmAllTimeRank: null })).toBe(true);
    expect(isHmRefresh("players upsert", { nameEn: "X", hendonmobId: "1", totalLive: 5 })).toBe(true);
    expect(isHmRefresh("players update", { photoUrl: "u" })).toBe(false);
    expect(isHmRefresh("players update", { isActive: false })).toBe(false);
    expect(isHmRefresh("festivals update", { totalLive: 1 })).toBe(false);
    expect(isHmRefresh("players update", null)).toBe(false);
  });
});
