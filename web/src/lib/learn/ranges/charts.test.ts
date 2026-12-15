import { describe, expect, it } from "vitest";
import { CHARTS, DEFAULT_SPOT, findChart, spotsWith } from "./charts";
import { isHand } from "./hands";
import { POSITIONS, STACKS, isMix } from "./model";

describe("charts.json", () => {
  it("every chart is valid: known stack/positions, villain acts before hero, valid hands and mixes, no duplicates", () => {
    const keys = new Set<string>();
    for (const c of CHARTS) {
      const key = `${c.stack}/${c.situation}/${c.hero}/${c.villain ?? ""}`;
      expect(keys.has(key), key).toBe(false);
      keys.add(key);
      expect(STACKS).toContain(c.stack);
      expect(POSITIONS).toContain(c.hero);
      if (c.situation === "vsOpen") expect(POSITIONS.indexOf(c.villain!), key).toBeLessThan(POSITIONS.indexOf(c.hero));
      else expect(c.villain, key).toBeUndefined();
      if (c.calcStack !== undefined) expect(typeof c.calcStack === "number" && c.calcStack > 0, key).toBe(true);
      for (const layer of [c.hands, c.vsFish ?? {}, c.vsReg ?? {}])
        for (const [h, m] of Object.entries(layer)) {
          expect(isHand(h), `${key} ${h}`).toBe(true);
          expect(isMix(m as Record<string, number>), `${key} ${h} ${JSON.stringify(m)}`).toBe(true);
        }
    }
  });
  it("findChart, spotsWith and the default spot", () => {
    expect(findChart(DEFAULT_SPOT)).toBeDefined();
    expect(findChart({ stack: 100, situation: "vsOpen", hero: "BB", villain: "UTG" })).toBeUndefined();
    expect(spotsWith({ stack: 40, situation: "vsOpen", hero: "BB" }).map((c) => c.villain)).toEqual(["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"]);
  });
});
