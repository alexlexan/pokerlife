import { describe, it, expect } from "vitest";
import { nameKey, parseNotFound, markNotFound, recentNotFound, NOT_FOUND_DAYS } from "./notFound";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-12T12:00:00Z");

describe("players not-found memory", () => {
  it("keys names case-, space- and ё-insensitively", () => {
    expect(nameKey("  Gergo   NAGY ")).toBe("gergo nagy");
    expect(nameKey("Сёмин")).toBe(nameKey("семин"));
  });

  it("parses garbage as empty and drops bad entries", () => {
    expect(parseNotFound(null)).toEqual({});
    expect(parseNotFound("not json")).toEqual({});
    expect(parseNotFound("[]")).toEqual({});
    expect(parseNotFound(JSON.stringify({ a: { name: "A", at: "x" }, b: { name: "B", at: now.toISOString() } }))).toEqual({
      b: { name: "B", at: now.toISOString() },
    });
  });

  it("stamps a name and lists it as recent", () => {
    const m = markNotFound({}, " Gergo  Nagy ", now);
    expect(m).toEqual({ "gergo nagy": { name: "Gergo Nagy", at: now.toISOString() } });
    expect(recentNotFound(m, now).map((e) => e.name)).toEqual(["Gergo Nagy"]);
  });

  it("re-stamping the same person keeps one entry", () => {
    const m = markNotFound(markNotFound({}, "Gergo Nagy", new Date(now.getTime() - 5 * DAY)), "gergo nagy", now);
    expect(Object.keys(m)).toEqual(["gergo nagy"]);
    expect(m["gergo nagy"].at).toBe(now.toISOString());
  });

  it("a name is tried again after NOT_FOUND_DAYS", () => {
    const m = markNotFound({}, "Old Name", new Date(now.getTime() - (NOT_FOUND_DAYS + 1) * DAY));
    expect(recentNotFound(m, now)).toEqual([]);
  });

  it("prunes entries older than 90 days on write", () => {
    const old = markNotFound({}, "Ancient", new Date(now.getTime() - 91 * DAY));
    expect(Object.keys(markNotFound(old, "Fresh", now))).toEqual(["fresh"]);
  });

  it("rejects empty and overlong names", () => {
    expect(() => markNotFound({}, "   ", now)).toThrow();
    expect(() => markNotFound({}, "x".repeat(121), now)).toThrow();
  });
});
