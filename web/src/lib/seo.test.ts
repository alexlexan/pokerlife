import { describe, it, expect } from "vitest";
import { alternates, internalRoute, isInternalHref, localePath, metaDescription } from "./seo";

describe("localePath", () => {
  it("prefixes Russian", () => {
    expect(localePath("/", "ru")).toBe("/ru");
    expect(localePath("/players", "ru")).toBe("/ru/players");
  });
  it("prefixes English", () => {
    expect(localePath("/", "en")).toBe("/en");
    expect(localePath("/players/ivan", "en")).toBe("/en/players/ivan");
  });
});

describe("alternates", () => {
  it("links both languages with x-default to English", () => {
    expect(alternates("/players", "en")).toEqual({
      canonical: "https://poker-loop.com/en/players",
      languages: {
        en: "https://poker-loop.com/en/players",
        ru: "https://poker-loop.com/ru/players",
        "x-default": "https://poker-loop.com/en/players",
      },
    });
  });
  it("points an untranslated locale's canonical at the original and drops hreflang", () => {
    expect(alternates("/posts/x", "en", ["ru"])).toEqual({ canonical: "https://poker-loop.com/ru/posts/x" });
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

describe("isInternalHref", () => {
  const site = "https://poker-loop.com";
  it("relative paths and anchors are ours", () => {
    expect(isInternalHref("/posts/abc", site)).toBe(true);
    expect(isInternalHref("#comments", site)).toBe(true);
    expect(isInternalHref("players/ivan", site)).toBe(true);
  });
  it("our host, with or without www", () => {
    expect(isInternalHref("https://poker-loop.com/en/events", site)).toBe(true);
    expect(isInternalHref("https://www.poker-loop.com/", site)).toBe(true);
  });
  it("other hosts, protocol-relative and non-http links are external", () => {
    expect(isInternalHref("https://t.me/pokerlife", site)).toBe(false);
    expect(isInternalHref("//evil.example/poker-loop.com", site)).toBe(false);
    expect(isInternalHref("https://poker-loop.com.evil.example/", site)).toBe(false);
    expect(isInternalHref("mailto:hi@poker-loop.com", site)).toBe(false);
    expect(isInternalHref(undefined, site)).toBe(false);
  });
});

describe("internalRoute", () => {
  const site = "https://poker-loop.com";
  it("bare paths keep the current locale", () => {
    expect(internalRoute("/players/ivan", site)).toEqual({ href: "/players/ivan" });
    expect(internalRoute("/posts/a?x=1#c", site)).toEqual({ href: "/posts/a?x=1#c" });
  });
  it("a locale prefix becomes an explicit locale", () => {
    expect(internalRoute("/en/events", site)).toEqual({ href: "/events", locale: "en" });
    expect(internalRoute("/en", site)).toEqual({ href: "/", locale: "en" });
    expect(internalRoute("/en?x=1", site)).toEqual({ href: "/?x=1", locale: "en" });
    expect(internalRoute("/ru/players", site)).toEqual({ href: "/players", locale: "ru" });
    expect(internalRoute("/english", site)).toEqual({ href: "/english" });
  });
  it("our absolute URLs lose the origin", () => {
    expect(internalRoute("https://www.poker-loop.com/en/players/ivan#r", site)).toEqual({ href: "/players/ivan#r", locale: "en" });
    expect(internalRoute("https://poker-loop.com/", site)).toEqual({ href: "/" });
  });
  it("external links, anchors and relative paths are not routes", () => {
    expect(internalRoute("https://t.me/pokerlife", site)).toBeNull();
    expect(internalRoute("#comments", site)).toBeNull();
    expect(internalRoute("players/ivan", site)).toBeNull();
    expect(internalRoute(undefined, site)).toBeNull();
  });
});
