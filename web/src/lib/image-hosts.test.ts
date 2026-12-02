import { describe, it, expect } from "vitest";
import { isImageHost, isOptimizableSrc } from "./image-hosts";

describe("isImageHost", () => {
  it("matches exact hosts and one-label wildcards", () => {
    expect(isImageHost("life-ynoig.cdn.europe.novps.app")).toBe(true);
    expect(isImageHost("lh3.googleusercontent.com")).toBe(true);
    expect(isImageHost("googleusercontent.com")).toBe(false);
    expect(isImageHost("a.b.googleusercontent.com")).toBe(false);
    expect(isImageHost("evil.example.com")).toBe(false);
    expect(isImageHost("static-cdn.jtvnw.net")).toBe(true);
    expect(isImageHost("i.ytimg.com")).toBe(true);
    expect(isImageHost("yt3.ggpht.com")).toBe(true);
  });
});

describe("isOptimizableSrc", () => {
  it("accepts local paths and https on allowed hosts only", () => {
    expect(isOptimizableSrc("/logo.png")).toBe(true);
    expect(isOptimizableSrc("//evil.example.com/a.png")).toBe(false);
    expect(isOptimizableSrc("https://life-ynoig.cdn.europe.novps.app/players/a.jpg")).toBe(true);
    expect(isOptimizableSrc("http://life-ynoig.cdn.europe.novps.app/players/a.jpg")).toBe(false);
    expect(isOptimizableSrc("https://example.com/a.jpg")).toBe(false);
    expect(isOptimizableSrc("not a url")).toBe(false);
  });
});
