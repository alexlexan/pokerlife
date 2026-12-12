// web/src/entities/user/lib/look.test.ts
import { describe, it, expect } from "vitest";
import { NO_LOOK, lookOf } from "./look";

describe("look", () => {
  it("NO_LOOK wears nothing", () => {
    expect(NO_LOOK).toEqual({ frame: null, nick: null, badge: null });
  });
  it("lookOf returns NO_LOOK for missing input", () => {
    expect(lookOf()).toBe(NO_LOOK);
    expect(lookOf(null)).toBe(NO_LOOK);
    expect(lookOf({})).toBe(NO_LOOK);
    expect(lookOf({ look: null })).toBe(NO_LOOK);
  });
  it("lookOf returns the user's look", () => {
    const look = { frame: "frame-gold", nick: null, badge: "ocean-crab" };
    expect(lookOf({ look })).toBe(look);
  });
});
