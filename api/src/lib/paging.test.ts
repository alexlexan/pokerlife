import { describe, it, expect } from "vitest";
import { oneOf, parseCursor, parseLimit } from "./paging";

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
