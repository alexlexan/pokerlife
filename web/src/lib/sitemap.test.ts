import { describe, it, expect } from "vitest";
import {
  NEWS_MAX_URLS,
  localizedEntries,
  newsSitemapXml,
  parseChunkParam,
  sitemapIndexEntries,
  sitemapIndexXml,
  urlsetXml,
  xmlEscape,
} from "./sitemap";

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

describe("sitemapIndexEntries", () => {
  it("lists the pages sitemap and at least one post chunk, with each chunk's lastmod", () => {
    expect(sitemapIndexEntries(null).map((e) => e.url)).toEqual([
      expect.stringMatching(/\/sitemaps\/pages\.xml$/),
      expect.stringMatching(/\/sitemaps\/posts\/0\.xml$/),
    ]);
    const two = sitemapIndexEntries([{ cursor: null, lastModified: "x" }, { cursor: "c", lastModified: "y" }]);
    expect(two).toHaveLength(3);
    expect(two[2]).toEqual({ url: expect.stringMatching(/\/sitemaps\/posts\/1\.xml$/), lastModified: "y" });
  });
});

describe("parseChunkParam", () => {
  it("accepts k and k.xml only", () => {
    expect(parseChunkParam("0.xml")).toBe(0);
    expect(parseChunkParam("12")).toBe(12);
    expect(parseChunkParam("posts-1.xml")).toBeNull();
    expect(parseChunkParam("-1")).toBeNull();
    expect(parseChunkParam("1.json")).toBeNull();
  });
});

describe("urlsetXml", () => {
  it("writes hreflang alternates, lastmod and images, escaped", () => {
    const xml = urlsetXml(
      localizedEntries("/players/a&b", ["ru", "en"], { lastModified: "2026-12-01", priority: 0.7, images: ["https://x/a.jpg?w=1&h=2"] }),
    );
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(xml.match(/<url>/g)).toHaveLength(2);
    expect(xml).toContain('<xhtml:link rel="alternate" hreflang="en" href="');
    expect(xml).toContain("/players/a&amp;b</loc>");
    expect(xml).toContain("<lastmod>2026-12-01</lastmod><priority>0.7</priority>");
    expect(xml).toContain("<image:image><image:loc>https://x/a.jpg?w=1&amp;h=2</image:loc></image:image>");
  });
  it("no alternates for a single-language page", () => {
    expect(urlsetXml(localizedEntries("/posts/x", ["ru"]))).not.toContain("xhtml:link rel");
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
  it("caps the URLs (not the posts) at NEWS_MAX_URLS, newest first", () => {
    const posts = Array.from({ length: 600 }, (_, i) => ({ ...post, slug: `p${i}` }));
    const xml = newsSitemapXml(posts);
    expect(xml.match(/<url>/g)).toHaveLength(NEWS_MAX_URLS);
    expect(xml).toContain("/posts/p0</loc>");
    expect(xml).not.toContain("/posts/p500</loc>");
  });
});
