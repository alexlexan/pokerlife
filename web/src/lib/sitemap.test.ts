import { describe, it, expect } from "vitest";
import { newsSitemapXml, sitemapIds, sitemapIndexXml, xmlEscape } from "./sitemap";

const post = {
  slug: "a-b",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T11:00:00.000Z",
  hasEn: true,
  image: null,
  title: "Кузнецов & Айви <финал>",
  titleEn: "Kuznetsov beats Ivey",
};

describe("xmlEscape", () => {
  it("escapes the five XML entities", () => {
    expect(xmlEscape(`a&b<c>"d'`)).toBe("a&amp;b&lt;c&gt;&quot;d&apos;");
  });
});

describe("sitemapIds", () => {
  it("always has the pages sitemap and at least one post chunk", () => {
    expect(sitemapIds(null)).toEqual(["pages", "posts-0"]);
    expect(sitemapIds([])).toEqual(["pages", "posts-0"]);
    expect(sitemapIds([{ cursor: null, lastModified: "x" }, { cursor: "c", lastModified: "y" }])).toEqual([
      "pages",
      "posts-0",
      "posts-1",
    ]);
  });
});

describe("sitemapIndexXml", () => {
  it("lists sitemaps with optional lastmod", () => {
    const xml = sitemapIndexXml([{ url: "https://x/sitemap/pages.xml" }, { url: "https://x/sitemap/posts-0.xml", lastModified: "2026-12-01" }]);
    expect(xml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain("<sitemap><loc>https://x/sitemap/pages.xml</loc></sitemap>");
    expect(xml).toContain("<sitemap><loc>https://x/sitemap/posts-0.xml</loc><lastmod>2026-12-01</lastmod></sitemap>");
  });
});

describe("newsSitemapXml", () => {
  it("one url per titled language, escaped", () => {
    const xml = newsSitemapXml([post]);
    expect(xml).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
    expect(xml).toContain("/posts/a-b</loc>");
    expect(xml).toContain("/en/posts/a-b</loc>");
    expect(xml).toContain("<news:title>Кузнецов &amp; Айви &lt;финал&gt;</news:title>");
    expect(xml).toContain("<news:language>en</news:language>");
    expect(xml.match(/<url>/g)).toHaveLength(2);
  });
  it("skips untranslated and untitled versions", () => {
    expect(newsSitemapXml([{ ...post, hasEn: false }]).match(/<url>/g)).toHaveLength(1);
    expect(newsSitemapXml([{ ...post, title: null, hasEn: false }])).not.toContain("<url>");
  });
});
