import { describe, expect, it } from "vitest";
import { festivalSkipReason, festivalStem, isCashOnlyName, parseSkipList } from "./festivalSkip";

describe("festivalSkip", () => {
  it("stem drops the edition, so every edition is covered", () => {
    expect(festivalStem("cash-game-festival-batumi-eclipse-2026-12")).toBe("cash-game-festival-batumi-eclipse");
    expect(festivalStem("wsop-paradise-2026-12b")).toBe("wsop-paradise");
    expect(festivalStem("triton-jeju")).toBe("triton-jeju");
  });
  it("cash-game-only names", () => {
    expect(isCashOnlyName("Cash Game Festival in Batumi Eclipse")).toBe(true);
    expect(isCashOnlyName("Batumi Cash Series")).toBe(true);
    expect(isCashOnlyName("WSOP Paradise")).toBe(false);
    expect(isCashOnlyName("Cashbox Poker Open")).toBe(false);
  });
  it("a removed series is refused in its next edition too", () => {
    const skip = parseSkipList("grand-bellagio-poker-festival-tbilisi, none");
    expect(festivalSkipReason("grand-bellagio-poker-festival-tbilisi-2027-03", "Grand Bellagio International Poker Festival", skip)).toMatch(/removed by the owner/);
    expect(festivalSkipReason("rpt-grand-final-minsk-2026-12", "RPT Grand Final", skip)).toBeNull();
  });
});
