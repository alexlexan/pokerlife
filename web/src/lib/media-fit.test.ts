import { describe, expect, it } from "vitest";
import { mediaFit } from "./media-fit";

describe("mediaFit", () => {
  it("covers while the ratio is unknown", () => {
    expect(mediaFit(null, 1.6)).toBe("cover");
    expect(mediaFit(undefined, 1.6)).toBe("cover");
    expect(mediaFit(NaN, 1.6)).toBe("cover");
  });
  it("contains portrait and near-square media in a landscape box", () => {
    expect(mediaFit(9 / 16, 1.6)).toBe("contain");
    expect(mediaFit(1, 1.6)).toBe("contain");
    expect(mediaFit(1.15, 1.6)).toBe("contain");
  });
  it("covers landscape media", () => {
    expect(mediaFit(1.2, 1.6)).toBe("cover");
    expect(mediaFit(16 / 9, 1.6)).toBe("cover");
  });
  it("in a square box contains only portrait media", () => {
    expect(mediaFit(3 / 4, 1)).toBe("contain");
    expect(mediaFit(1, 1)).toBe("cover");
    expect(mediaFit(16 / 9, 1)).toBe("cover");
  });
});

