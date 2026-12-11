import { describe, it, expect } from "vitest";
import { parseCardCode, splitRich, cardCodesOf, richToPlain } from "./cards";

describe("parseCardCode", () => {
  it("rank and suit", () => expect(parseCardCode("Td")).toEqual({ rank: "10", suit: "diamonds", down: false }));
  it("face down", () => expect(parseCardCode("xx")).toEqual({ rank: "", suit: "spades", down: true }));
  it("throws on junk", () => expect(() => parseCardCode("Zz")).toThrow());
});
describe("splitRich", () => {
  it("splits cards, bold and links", () => {
    expect(splitRich("флеш {Ah}{Kh} и **натс**, см. [Омаха](/learn/omaha)")).toEqual([
      { k: "text", v: "флеш " }, { k: "card", v: "Ah" }, { k: "card", v: "Kh" }, { k: "text", v: " и " },
      { k: "bold", v: "натс" }, { k: "text", v: ", см. " }, { k: "link", v: "Омаха", href: "/learn/omaha" },
    ]);
  });
});
describe("cardCodesOf", () => {
  it("collects every card of a block", () => {
    expect(cardCodesOf({ t: "pokerTable", board: ["Ks", { c: "9h", state: "win" }], seats: [{ pos: 1, name: "A", cards: ["Ah", "xx"] }] })).toEqual(["Ks", "9h", "Ah"]);
  });
});
describe("richToPlain", () => {
  it("drops markup and spells cards", () => {
    expect(richToPlain("флеш {Ah}{Td}, **натс**, см. [Омаха](/learn/omaha)")).toBe("флеш A♥10♦, натс, см. Омаха");
  });
});
