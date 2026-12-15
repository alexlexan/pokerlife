import { describe, expect, it } from "vitest";
import { spotFromQuery, spotToQuery } from "./url";

const q = (s: string) => new URLSearchParams(s);

describe("ranges url", () => {
  it("round trip", () => {
    const s = { spot: { stack: 40 as const, situation: "vsOpen" as const, hero: "BB" as const, villain: "UTG" as const }, opp: "fish" as const };
    expect(spotToQuery(s)).toBe("stack=40&sit=vsOpen&hero=BB&vs=UTG&opp=fish");
    expect(spotFromQuery(q(spotToQuery(s)))).toEqual(s);
  });
  it("round trip: an open spot", () => {
    const s = { spot: { stack: 15 as const, situation: "open" as const, hero: "CO" as const }, opp: "default" as const };
    expect(spotToQuery(s)).toBe("stack=15&sit=open&hero=CO");
    expect(spotFromQuery(q(spotToQuery(s)))).toEqual(s);
  });
  it("round trip: opponent reg", () => {
    const s = { spot: { stack: 25 as const, situation: "vsOpen" as const, hero: "BB" as const, villain: "BTN" as const }, opp: "reg" as const };
    expect(spotToQuery(s)).toBe("stack=25&sit=vsOpen&hero=BB&vs=BTN&opp=reg");
    expect(spotFromQuery(q(spotToQuery(s)))).toEqual(s);
  });
  it("an open spot ignores vs", () => {
    expect(spotFromQuery(q("stack=25&sit=open&hero=CO&vs=UTG"))).toEqual({ spot: { stack: 25, situation: "open", hero: "CO" }, opp: "default" });
  });
  it("default opponent is not written", () => {
    expect(spotToQuery({ spot: { stack: 25, situation: "open", hero: "CO" }, opp: "default" })).toBe("stack=25&sit=open&hero=CO");
  });
  it("broken params → null", () => {
    for (const bad of ["", "stack=30&sit=vsOpen&hero=BB&vs=UTG", "stack=25&sit=vsOpen&hero=BB", "stack=25&sit=vsOpen&hero=UTG&vs=BB", "stack=25&sit=open&hero=XX", "stack=25&sit=vsOpen&hero=BB&vs=UTG&opp=shark"])
      expect(spotFromQuery(q(bad)), bad).toBeNull();
  });
});
