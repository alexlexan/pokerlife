import { describe, expect, it } from "vitest";
import { frameRatio, mediaFit } from "./media-fit";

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


describe("frameRatio", () => {
  it("falls back while the ratio is unknown", () => {
    expect(frameRatio(null, 4 / 3)).toBe(4 / 3);
    expect(frameRatio(NaN, 4 / 3)).toBe(4 / 3);
  });
  it("keeps the media's own ratio within the bounds", () => {
    expect(frameRatio(16 / 9, 1)).toBe(16 / 9);
    expect(frameRatio(1, 4 / 3)).toBe(1);
  });
  it("clamps very tall and very wide media", () => {
    expect(frameRatio(9 / 16, 1)).toBe(4 / 5);
    expect(frameRatio(3, 1)).toBe(1.91);
  });
});
