import { describe, expect, it } from "vitest";
import { localDay, pickTermOfDay, termOfDayIndex, termOfDayUrl } from "./term-of-day";

describe("term of the day", () => {
  it("changes once a local day and walks the pool in order", () => {
    const pool = ["a", "b", "c"];
    const d = localDay(new Date(2026, 11, 11, 0, 1));
    expect(localDay(new Date(2026, 11, 11, 23, 59))).toBe(d);
    expect(localDay(new Date(2026, 11, 12, 0, 1))).toBe(d + 1);
    expect(pickTermOfDay(pool, 4)).toBe("b");
    expect(pickTermOfDay(pool, -1)).toBe("c");
    expect(pickTermOfDay([], 4)).toBeUndefined();
  });

  it("term pages fetch only the day's file, the same term as the index picks", () => {
    const pool = ["a", "b", "c"];
    for (const day of [-4, 0, 7, 20_000]) expect(pool[termOfDayIndex(pool.length, day)]).toBe(pickTermOfDay(pool, day));
    expect(termOfDayUrl("en", 17)).toBe("/learn-data/tod/en/17.json");
  });
});
