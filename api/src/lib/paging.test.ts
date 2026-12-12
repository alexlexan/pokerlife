import { describe, it, expect } from "vitest";
import { afterDescNullsLast, oneOf, parseCursor, parseLimit } from "./paging";

describe("parseLimit", () => {
  it("defaults, clamps and rejects junk", () => {
    expect(parseLimit(undefined, 20, 100)).toBe(20);
    expect(parseLimit("500", 20, 100)).toBe(100);
    expect(parseLimit("0", 20, 100)).toBe(1);
    expect(parseLimit("abc", 20, 100)).toBe(20);
    expect(parseLimit(["7"], 20, 100)).toBe(7);
  });
});

describe("parseCursor", () => {
  it("takes a non-empty string id, else undefined", () => {
    expect(parseCursor("abc")).toBe("abc");
    expect(parseCursor(["x", "y"])).toBe("x");
    expect(parseCursor("")).toBeUndefined();
    expect(parseCursor(undefined)).toBeUndefined();
    expect(parseCursor({ a: 1 })).toBeUndefined();
  });
});

describe("oneOf", () => {
  it("narrows a query value to an allowed string", () => {
    const S = ["UPCOMING", "FINISHED"] as const;
    expect(oneOf("FINISHED", S)).toBe("FINISHED");
    expect(oneOf("finished", S)).toBeUndefined();
    expect(oneOf(["UPCOMING"], S)).toBeUndefined();
    expect(oneOf(undefined, S)).toBeUndefined();
  });
});

describe("afterDescNullsLast", () => {
  it("after a row with a value: smaller values, ties by id, then every NULL", () => {
    expect(afterDescNullsLast("totalLive", 500, "p5", "asc")).toEqual({
      OR: [{ totalLive: { lt: 500 } }, { totalLive: 500, id: { gt: "p5" } }, { totalLive: null }],
    });
  });

  it("after a NULL row: only the NULLs further by id — never the top of the list again", () => {
    expect(afterDescNullsLast("date", null, "r9", "desc")).toEqual({ date: null, id: { lt: "r9" } });
  });
});
