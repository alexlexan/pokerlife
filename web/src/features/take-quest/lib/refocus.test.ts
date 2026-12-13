import { describe, expect, it } from "vitest";
import { REFOCUS_TTL_MS, shouldRefocus } from "./refocus";

describe("shouldRefocus", () => {
  it("takes the focus for the same quest soon after the press", () => {
    expect(shouldRefocus({ key: "reader", at: 1000 }, "reader", 1500)).toBe(true);
  });
  it("ignores another quest, no note, or an old note", () => {
    expect(shouldRefocus({ key: "reader", at: 1000 }, "viewer", 1500)).toBe(false);
    expect(shouldRefocus(null, "reader", 1500)).toBe(false);
    expect(shouldRefocus({ key: "reader", at: 1000 }, "reader", 1000 + REFOCUS_TTL_MS)).toBe(false);
  });
});
