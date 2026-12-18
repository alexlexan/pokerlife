import { describe, expect, it } from "vitest";
import { STRATEGY_SLUGS } from "@/content/learn/strategy/list";
import { LEARN_NAV } from "./learn-nav";

describe("LEARN_NAV", () => {
  it("lists «Стратегия» second, and only once there is an article (the hub 404s before)", () => {
    const keys = LEARN_NAV.map((i) => i.key);
    if (STRATEGY_SLUGS.length) expect(keys).toEqual(["learnBasics", "learnStrategy", "learnTools"]);
    else expect(keys).toEqual(["learnBasics", "learnTools"]);
  });
});
