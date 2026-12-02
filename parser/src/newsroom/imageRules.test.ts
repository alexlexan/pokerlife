// parser/src/newsroom/imageRules.test.ts
import { describe, it, expect } from "vitest";
import { checkSize, roleOf } from "./imageRules";

describe("roleOf", () => {
  it("maps tags to a role", () => {
    expect(roleOf(["portrait"])).toBe("portrait");
    expect(roleOf(["avatar"])).toBe("avatar");
    expect(roleOf(["cover"])).toBe("cover");
    expect(roleOf([])).toBe("post");
  });
});

describe("checkSize", () => {
  it("post/cover: at least 1200 wide and landscape-ish (ratio 1.2–2.4)", () => {
    expect(checkSize("post", 1600, 900)).toBeNull();
    expect(checkSize("post", 940, 650)).toMatch(/too small/);
    expect(checkSize("cover", 968, 1200)).toMatch(/too small|shape/);
    expect(checkSize("cover", 1650, 340)).toMatch(/shape/);
  });
  it("cover: from 750 wide (official series banners), post stays 1200", () => {
    expect(checkSize("cover", 750, 422)).toBeNull();
    expect(checkSize("cover", 700, 400)).toMatch(/need width ≥ 750/);
    expect(checkSize("post", 750, 422)).toMatch(/need width ≥ 1200/);
  });

  it("post/cover rejections say how to pick another role", () => {
    expect(checkSize("post", 940, 650)).toContain("--tag portrait");
    expect(checkSize("cover", 1650, 340)).toContain("--tag avatar");
  });
  it("portrait: shorter side at least 500", () => {
    expect(checkSize("portrait", 600, 800)).toBeNull();
    expect(checkSize("portrait", 400, 321)).toMatch(/too small/);
  });
  it("avatar: shorter side at least 200", () => {
    expect(checkSize("avatar", 200, 200)).toBeNull();
    expect(checkSize("avatar", 120, 120)).toMatch(/too small/);
  });
});
