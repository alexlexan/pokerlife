import { describe, expect, it } from "vitest";
import { STRATEGY, STRATEGY_PATH, loadStrategy, loadStrategyHub } from "./registry";

describe("strategy registry", () => {
  it("path is the basics in order, all of them live", () => {
    for (const s of STRATEGY_PATH) expect(STRATEGY.find((x) => x.slug === s)?.group).toBe("basics");
  });
  it("unknown slug or locale → null", async () => {
    expect(await loadStrategy("ru", "nope")).toBeNull();
    expect(await loadStrategy("de", "positions")).toBeNull();
  });
  it("loaded page has no tokens left and openTable rows have pct", async () => {
    for (const { slug } of STRATEGY) {
      const p = (await loadStrategy("ru", slug))!;
      expect(JSON.stringify(p)).not.toMatch(/\{\{/);
      for (const s of p.sections) for (const b of s.blocks) if (b.t === "openTable") for (const r of b.rows) expect(r.pct).toBeGreaterThan(0);
    }
  });
  it("hub loads in both locales", async () => {
    expect((await loadStrategyHub("ru"))?.h1).toBeTruthy();
    expect((await loadStrategyHub("en"))?.h1).toBeTruthy();
  });
});
