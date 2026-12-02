import { describe, it, expect } from "vitest";
import { normalizeTgChannel, normalizeTgChannelField } from "./tgChannel";

describe("normalizeTgChannel", () => {
  it("lowercases, trims and drops the leading @", () => {
    expect(normalizeTgChannel("  @Inner_Poker ")).toBe("inner_poker");
    expect(normalizeTgChannel("inner")).toBe("inner");
  });

  it("an empty value is null", () => {
    expect(normalizeTgChannel("  ")).toBeNull();
    expect(normalizeTgChannel("@")).toBeNull();
  });
});

describe("normalizeTgChannelField", () => {
  it("normalizes tgChannel in a data object, leaves the rest", () => {
    expect(normalizeTgChannelField({ tgChannel: "@Abc", city: "X" })).toEqual({ tgChannel: "abc", city: "X" });
  });

  it("keeps null and absent tgChannel as is", () => {
    expect(normalizeTgChannelField({ tgChannel: null })).toEqual({ tgChannel: null });
    expect(normalizeTgChannelField({ city: "X" })).toEqual({ city: "X" });
  });
});
