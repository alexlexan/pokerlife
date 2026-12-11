import { describe, expect, it } from "vitest";
import { localDay, pickTermOfDay } from "./term-of-day";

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
});
