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
  it("with `now`: only players due — never tried, refreshed 30+ days ago, failed 7+ days ago", () => {
    const now = new Date("2026-12-12T00:00:00Z");
    const map = {
      a: "2026-12-01T00:00:00.000Z", // 11 days: not due
      b: "2026-11-12T00:00:00.000Z", // 30 days: due
      c: { at: "2026-12-04T00:00:00.000Z", failed: true as const }, // failed 8 days ago: due
      f: { at: "2026-12-10T00:00:00.000Z", failed: true as const }, // failed 2 days ago: not due
    };
    expect(refreshQueue([p("a"), p("b"), p("c"), p("f"), p("g")], map, { limit: 10, now }).map((x) => x.slug)).toEqual(["g", "b", "c"]);
  });
  it("exactly 30 days is due; a failed inactive player stays out without --all", () => {
    const now = new Date("2026-12-31T00:00:00Z");
    const map = { a: "2026-12-01T00:00:00.000Z", d: { at: "2026-12-01T00:00:00.000Z", failed: true as const } };
    expect(refreshQueue([p("a"), p("d", { isActive: false })], map, { limit: 10, now }).map((x) => x.slug)).toEqual(["a"]);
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
  it("keeps failed stamps ({at, failed:true}) and drops malformed ones", () => {
    expect(parseRefreshed('{"a":{"at":"2026-12-01T00:00:00.000Z","failed":true},"b":{"at":"nope","failed":true},"c":{"failed":true}}')).toEqual({
      a: { at: "2026-12-01T00:00:00.000Z", failed: true },
    });
  });
  it("stamps a failed refresh; a later success replaces it", () => {
    const now = new Date("2026-12-02T00:00:00Z");
    const failed = markRefreshed({ a: "x" }, "b", now, ["a", "b"], { failed: true });
    expect(failed).toEqual({ a: "x", b: { at: "2026-12-02T00:00:00.000Z", failed: true } });
    expect(markRefreshed(failed, "b", now, ["a", "b"])).toEqual({ a: "x", b: "2026-12-02T00:00:00.000Z" });
  });
});

describe("refreshQueue with failed refreshes", () => {
  it("a failed attempt pushes the player back like a refresh, and says so", () => {
    const index = [p("a"), p("b"), p("c")];
    const map = { a: { at: "2026-12-02T00:00:00.000Z", failed: true as const }, b: "2026-11-01T00:00:00.000Z" };
    const q = refreshQueue(index, map, { limit: 3 });
    expect(q.map((x) => x.slug)).toEqual(["c", "b", "a"]);
    expect(q[2]).toMatchObject({ slug: "a", refreshedAt: "2026-12-02T00:00:00.000Z", lastFailed: true });
    expect(q[1]).not.toHaveProperty("lastFailed");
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
