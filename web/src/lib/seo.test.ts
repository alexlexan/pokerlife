import { describe, it, expect } from "vitest";
import { alternates, localePath, metaDescription } from "./seo";

describe("localePath", () => {
  it("keeps Russian at the root", () => {
    expect(localePath("/", "ru")).toBe("/");
    expect(localePath("/players", "ru")).toBe("/players");
  });
  it("prefixes English", () => {
    expect(localePath("/", "en")).toBe("/en");
    expect(localePath("/players/ivan", "en")).toBe("/en/players/ivan");
  });
});

describe("alternates", () => {
  it("links both languages with x-default to Russian", () => {
    expect(alternates("/players", "en")).toEqual({
      canonical: "https://pokerlife.ru/en/players",
      languages: {
        en: "https://pokerlife.ru/en/players",
        ru: "https://pokerlife.ru/players",
        "x-default": "https://pokerlife.ru/players",
      },
    });
  });
  it("points an untranslated locale's canonical at the original and drops hreflang", () => {
    expect(alternates("/posts/x", "en", ["ru"])).toEqual({ canonical: "https://pokerlife.ru/posts/x" });
  });
});

describe("metaDescription", () => {
  it("strips markdown and collapses whitespace", () => {
    expect(metaDescription("**Победа** на [WSOP](https://x.y)!\n\n![img](a.jpg) Спасибо")).toBe("Победа на WSOP! Спасибо");
  });
  it("cuts long text on a word with an ellipsis", () => {
    const out = metaDescription("слово ".repeat(60), 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith("слово…")).toBe(true);
  });
});
