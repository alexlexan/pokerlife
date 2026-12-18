// web/src/lib/learn/strategy/tokens.test.ts — {{open:…}} / {{raise:…}} tokens resolve from charts.json.
import { describe, expect, it } from "vitest";
import { mapStrings, resolveTokens, tokensIn } from "./tokens";

describe("strategy tokens", () => {
  it("open share and raise size, per locale", () => {
    expect(resolveTokens("С баттона — {{open:100:BTN}} рук", "ru")).toBe("С баттона — 46% рук");
    expect(resolveTokens("рейз до {{raise:100:BTN}}", "ru")).toBe("рейз до 2,5 бб");
    expect(resolveTokens("raise to {{raise:100:BTN}}", "en")).toBe("raise to 2.5bb");
    expect(resolveTokens("{{raise:100:SB}}", "en")).toBe("3.5bb");
  });
  it("leaves cards and links alone", () => {
    expect(resolveTokens("{Ah} [x](/learn/omaha)", "ru")).toBe("{Ah} [x](/learn/omaha)");
  });
  it("throws on an unknown token", () => {
    expect(() => resolveTokens("{{open:100:XX}}", "ru")).toThrow();
    expect(() => resolveTokens("{{nope:1}}", "ru")).toThrow(/token/);
    expect(() => resolveTokens("{{open:100:BTN:junk}}", "ru")).toThrow(/token/);
  });
  it("lists tokens and maps every string of an object", () => {
    expect(tokensIn("a {{open:100:UTG}} b {{raise:100:CO}}")).toEqual(["{{open:100:UTG}}", "{{raise:100:CO}}"]);
    expect(mapStrings({ a: ["x", { b: "y" }], n: 1 }, (s) => s.toUpperCase())).toEqual({ a: ["X", { b: "Y" }], n: 1 });
  });
});
