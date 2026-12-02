// parser/src/notion/title.test.ts
import { describe, it, expect } from "vitest";
import { plainTitle } from "./title";

describe("plainTitle", () => {
  it("drops a leading image", () => {
    expect(plainTitle("![](https://cdn/x.jpg)\n\nНовый турнир")).toBe("Новый турнир");
  });
  it("strips headings and bold", () => {
    expect(plainTitle("### **💰 Как** **обычный онлайн сателлит**")).toBe("💰 Как обычный онлайн сателлит");
  });
  it("keeps link text, drops the url", () => {
    expect(plainTitle("Читай [тут](https://t.me/x) подробности")).toBe("Читай тут подробности");
  });
  it("italic markers go, underscores inside words stay", () => {
    expect(plainTitle("_важно_ про sad_sky")).toBe("важно про sad_sky");
  });
  it("collapses whitespace and cuts to max", () => {
    expect(plainTitle("a  \n b", 80)).toBe("a b");
    expect(plainTitle("x".repeat(100)).length).toBe(80);
  });
  it("image-only → empty (caller falls back)", () => {
    expect(plainTitle("![](https://cdn/x.jpg)")).toBe("");
  });
});
