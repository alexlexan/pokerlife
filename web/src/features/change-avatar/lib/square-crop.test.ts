// web/src/features/change-avatar/lib/square-crop.test.ts
import { describe, it, expect } from "vitest";
import { squareCrop } from "./square-crop";

describe("squareCrop", () => {
  it("centers a square on a landscape image", () => {
    expect(squareCrop(1200, 800)).toEqual({ sx: 200, sy: 0, size: 800 });
  });
  it("centers a square on a portrait image", () => {
    expect(squareCrop(600, 1000)).toEqual({ sx: 0, sy: 200, size: 600 });
  });
  it("keeps a square as is", () => {
    expect(squareCrop(512, 512)).toEqual({ sx: 0, sy: 0, size: 512 });
  });
});
