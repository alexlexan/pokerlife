// web/src/lib/learn/tools/url.test.ts
import { describe, expect, it } from "vitest";
import { emptyState, reduce } from "./equity-state";
import { PRESETS } from "./icm-state";
import { EQUITY_KEYS, ICM_KEYS, equityFromQuery, equityToQuery, icmFromQuery, icmToQuery, mergeQuery } from "./url";

describe("equity url", () => {
  it("round-trips seats, gaps and board", () => {
    let s = emptyState("plo4");
    for (const code of ["As", "Ad", "Kh", "Qh"]) s = reduce(s, { type: "pick", code });
    s = reduce(s, { type: "focus", slot: { seat: 2, i: 0 } });
    for (const code of ["Ks", "Kc"]) s = reduce(s, { type: "pick", code });
    s = reduce(s, { type: "focus", slot: { seat: "board", i: 0 } });
    for (const code of ["Kd", "9s", "5h"]) s = reduce(s, { type: "pick", code });
    const q = equityToQuery(s);
    expect(q).toBe("g=plo4&h=AsAdKhQh%2C%2CKsKc&b=Kd9s5h");
    const back = equityFromQuery(new URLSearchParams(q))!;
    expect(back.seats[0]).toEqual(["As", "Ad", "Kh", "Qh"]);
    expect(back.seats[1]).toEqual([null, null, null, null]);
    expect(back.seats[2]).toEqual(["Ks", "Kc", null, null]);
    expect(back.board).toEqual(["Kd", "9s", "5h", null, null]);
  });
  it("broken params give null (an empty table)", () => {
    expect(equityFromQuery(new URLSearchParams("g=nlh&h=AsAs"))).toBeNull(); // duplicate
    expect(equityFromQuery(new URLSearchParams("g=nlh&h=AsKsQs"))).toBeNull(); // too many cards for a seat
    expect(equityFromQuery(new URLSearchParams("g=nlh&h=AxKs"))).toBeNull(); // bad code
    expect(equityFromQuery(new URLSearchParams("g=razz&h=AsKs"))).toBeNull(); // unknown game
    expect(equityFromQuery(new URLSearchParams("g=nlh&b=2c3c4c5c6c7c"))).toBeNull(); // 6 board cards
    expect(equityFromQuery(new URLSearchParams(""))).toBeNull();
  });
});

describe("icm url", () => {
  it("round-trips stacks, payouts and names", () => {
    const s = { ...PRESETS.bubble, players: PRESETS.bubble.players.map((x, i) => ({ ...x, name: i === 0 ? "pokerfox" : "" })) };
    const back = icmFromQuery(new URLSearchParams(icmToQuery(s)))!;
    expect(back.players.map((x) => x.stack)).toEqual(["40000", "30000", "20000", "10000"]);
    expect(back.players[0].name).toBe("pokerfox");
    expect(back.payouts).toEqual(["5000", "3000", "2000"]);
  });
  it("names with commas round-trip as one name, capped to 24 chars", () => {
    const s = { ...PRESETS.bubble, players: PRESETS.bubble.players.map((x, i) => ({ ...x, name: i === 0 ? "Smith, John" : i === 1 ? "x".repeat(40) : "" })) };
    const back = icmFromQuery(new URLSearchParams(icmToQuery(s)))!;
    expect(back.players).toHaveLength(4);
    expect(back.players[0].name).toBe("Smith John");
    expect(back.players[1].name).toBe("x".repeat(24));
    expect(back.players[2].stack).toBe("20000");
  });
  it("normalises typed amounts when writing", () => {
    const s = { players: [{ name: "", stack: "182 400" }, { name: "", stack: "$5,000" }, { name: "", stack: "" }], payouts: ["$5,000", "182,400", ""] };
    const back = icmFromQuery(new URLSearchParams(icmToQuery(s)))!;
    expect(back.players.map((x) => x.stack)).toEqual(["182400", "5000", ""]);
    expect(back.payouts).toEqual(["5000", "182400", ""]);
  });
  it("rejects parts longer than 12 digits", () => {
    expect(icmFromQuery(new URLSearchParams(`s=100,${"1".repeat(13)}&p=10`))).toBeNull();
  });
  it("broken params give null", () => {
    expect(icmFromQuery(new URLSearchParams("s=100&p=10"))).toBeNull(); // one player
    expect(icmFromQuery(new URLSearchParams("s=1,2,3,4,5,6,7,8,9,10&p=1"))).toBeNull(); // ten players
    expect(icmFromQuery(new URLSearchParams("s=100,abc&p=10"))).toBeNull();
  });
});

describe("unknown params", () => {
  it("parsing ignores them: utm alone opens the default state", () => {
    expect(icmFromQuery(new URLSearchParams("utm_source=x"))).toBeNull();
    expect(equityFromQuery(new URLSearchParams("utm_source=x"))).toBeNull();
    expect(icmFromQuery(new URLSearchParams("utm_source=x&s=2,1&p=10"))?.players.map((p) => p.stack)).toEqual(["2", "1"]);
    expect(equityFromQuery(new URLSearchParams("g=plo4&utm_source=x"))?.game).toBe("plo4");
  });
  it("mergeQuery replaces the tool's params and keeps the rest", () => {
    expect(mergeQuery("utm_source=x", "", ICM_KEYS)).toBe("utm_source=x");
    expect(mergeQuery("s=1%2C2&utm_source=x&p=5", "s=3%2C4&p=7", ICM_KEYS)).toBe("s=3%2C4&p=7&utm_source=x");
    expect(mergeQuery("g=nlh&h=AsKs&ref=tg", "g=plo4", EQUITY_KEYS)).toBe("g=plo4&ref=tg");
    expect(mergeQuery("", "", ICM_KEYS)).toBe("");
  });
});
