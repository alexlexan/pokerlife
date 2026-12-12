import { describe, it, expect } from "vitest";
import { prizeMonth, monthStart } from "./month";

describe("prizeMonth (Moscow time)", () => {
  it("is still November at 20:59 UTC on Nov 30", () => {
    expect(prizeMonth(new Date("2026-11-30T20:59:59Z"))).toBe("2026-11");
  });
  it("turns December at 21:00 UTC on Nov 30 (00:00 MSK)", () => {
    expect(prizeMonth(new Date("2026-11-30T21:00:00Z"))).toBe("2026-12");
  });
  it("gives the UTC instant of 00:00 MSK on the 1st", () => {
    expect(monthStart(new Date("2026-12-12T10:00:00Z")).toISOString()).toBe("2026-11-30T21:00:00.000Z");
  });
});
