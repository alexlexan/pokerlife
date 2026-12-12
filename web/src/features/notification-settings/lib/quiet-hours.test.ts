import { describe, expect, it } from "vitest";
import { formatMinutes, quietOptions, quietRange } from "./quiet-hours";

describe("formatMinutes", () => {
  it("pads hours and minutes", () => {
    expect(formatMinutes(0)).toBe("00:00");
    expect(formatMinutes(540)).toBe("09:00");
    expect(formatMinutes(1439)).toBe("23:59");
    expect(formatMinutes(90)).toBe("01:30");
  });

  it("wraps a full day", () => {
    expect(formatMinutes(1440)).toBe("00:00");
  });
});

describe("quietOptions", () => {
  it("is every 30 minutes of a day", () => {
    const o = quietOptions();
    expect(o).toHaveLength(48);
    expect(o[0]).toBe(0);
    expect(o[1]).toBe(30);
    expect(o.at(-1)).toBe(1410);
  });

  it("keeps a stored value off the grid, sorted, once", () => {
    const o = quietOptions([545, 540, 545]);
    expect(o).toHaveLength(49);
    expect(o.indexOf(545)).toBe(o.indexOf(540) + 1);
  });

  it("ignores out-of-range values", () => {
    expect(quietOptions([-5, 1440])).toHaveLength(48);
  });
});

describe("quietRange", () => {
  it("formats a range, wrapping past midnight", () => {
    expect(quietRange(0, 540)).toBe("00:00–09:00");
    expect(quietRange(1380, 420)).toBe("23:00–07:00");
  });

  it("is null when off", () => {
    expect(quietRange(600, 600)).toBeNull();
  });
});
