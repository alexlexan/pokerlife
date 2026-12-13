import { describe, it, expect } from "vitest";
import { DWELL_START, dwellStep } from "./dwell";

describe("dwellStep", () => {
  it("adds time between visible ticks only", () => {
    let d = dwellStep(DWELL_START, 1000, true);
    d = dwellStep(d, 2000, true);
    d = dwellStep(d, 3000, false); // hidden: nothing, and the next visible tick starts afresh
    d = dwellStep(d, 9000, true);
    d = dwellStep(d, 10000, true);
    expect(d.ms).toBe(2000);
  });
  it("a long gap (sleep, a throttled tab) counts as nothing", () => {
    const d = dwellStep(dwellStep(DWELL_START, 0, true), 60_000, true);
    expect(d.ms).toBe(0);
  });
});
