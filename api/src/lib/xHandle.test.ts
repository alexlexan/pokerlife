import { describe, it, expect } from "vitest";
import { normalizeXHandle, normalizeXHandleField } from "./xHandle";

describe("normalizeXHandle", () => {
  it("strips @ and lowercases", () => {
    expect(normalizeXHandle(" @RealKidPoker ")).toBe("realkidpoker");
    expect(normalizeXHandle("phil_hellmuth")).toBe("phil_hellmuth");
  });
  it("takes the handle from a profile link", () => {
    expect(normalizeXHandle("https://x.com/DougPolkVids")).toBe("dougpolkvids");
    expect(normalizeXHandle("twitter.com/WSOP/")).toBe("wsop");
    expect(normalizeXHandle("https://mobile.twitter.com/PokerGO?lang=en")).toBe("pokergo");
  });
  it("empty → null, invalid → undefined", () => {
    expect(normalizeXHandle("  ")).toBeNull();
    expect(normalizeXHandle("two words")).toBeUndefined();
    expect(normalizeXHandle("waytoolonghandle123")).toBeUndefined();
    expect(normalizeXHandle("https://x.com/WSOP/status/1")).toBeUndefined();
    expect(normalizeXHandle("https://t.me/somechannel")).toBeUndefined();
  });
});

describe("normalizeXHandleField", () => {
  it("normalizes a string, leaves null/absent alone, reports invalid", () => {
    expect(normalizeXHandleField({ xHandle: "@WPT" })).toEqual({ data: { xHandle: "wpt" } });
    expect(normalizeXHandleField({ xHandle: null })).toEqual({ data: { xHandle: null } });
    expect(normalizeXHandleField({ name: "a" })).toEqual({ data: { name: "a" } });
    expect(normalizeXHandleField({ xHandle: "bad handle" })).toHaveProperty("error");
  });
});
