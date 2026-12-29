import { describe, it, expect } from "vitest";
import {
  NEWS_MAX_URLS,
  POST_SITEMAPS,
  QUIZ_UPDATED,
  TOOLS_UPDATED,
  learnLastModified,
  learnEntries,
  learnSitemap,
  learnVideoEntries,
  localizedEntries,
  newsSitemapXml,
  pagesEntries,
  parsePostsId,
  postEntries,
  sitemapIds,
  sitemapIndexEntries,
  sitemapIndexXml,
  xmlEscape,
} from "./sitemap";
import { absoluteUrl } from "./seo";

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

describe("sitemapIds / parsePostsId", () => {
  it("a fixed range: pages, learn, posts-0 … posts-19", () => {
    const ids = sitemapIds();
    expect(ids).toHaveLength(POST_SITEMAPS + 2);
    expect(ids.slice(0, 2)).toEqual(["pages", "learn"]);
    expect(ids[2]).toBe("posts-0");
    expect(ids.at(-1)).toBe(`posts-${POST_SITEMAPS - 1}`);
  });
  it("parses posts-k within the range only", () => {
    expect(parsePostsId("posts-0")).toBe(0);
    expect(parsePostsId("posts-19")).toBe(19);
    expect(parsePostsId(`posts-${POST_SITEMAPS}`)).toBeNull();
    expect(parsePostsId("pages")).toBeNull();
    expect(parsePostsId("learn")).toBeNull();
    expect(parsePostsId("posts-1.xml")).toBeNull();
    expect(parsePostsId("posts--1")).toBeNull();
  });
});

describe("sitemapIndexEntries", () => {
  it("lists the pages and learn sitemaps and only non-empty post chunks, with each chunk's lastmod", () => {
    expect(sitemapIndexEntries(null).map((e) => e.url)).toEqual([
      expect.stringMatching(/\/sitemaps\/sitemap\/pages\.xml$/),
      expect.stringMatching(/\/sitemaps\/sitemap\/learn\.xml$/),
    ]);
    const two = sitemapIndexEntries([{ cursor: null, lastModified: "x" }, { cursor: "c", lastModified: "y" }]);
    expect(two).toHaveLength(4);
    expect(two[2]).toEqual({ url: expect.stringMatching(/\/sitemaps\/sitemap\/posts-0\.xml$/), lastModified: "x" });
    expect(two[3]).toEqual({ url: expect.stringMatching(/\/sitemaps\/sitemap\/posts-1\.xml$/), lastModified: "y" });
  });
  it("the learn sitemap carries its lastmod; the API being down (null) still lists pages and learn", () => {
    const e = sitemapIndexEntries(null, "2026-12-11");
    expect(e).toHaveLength(2);
    expect(e[0].lastModified).toBeUndefined();
    expect(e[1]).toEqual({ url: expect.stringMatching(/\/learn\.xml$/), lastModified: "2026-12-11" });
  });
  it("never lists more post chunks than there are sitemap ids", () => {
    const many = Array.from({ length: POST_SITEMAPS + 3 }, () => ({ cursor: "c", lastModified: "x" }));
    const err = console.error;
    console.error = () => {};
    try {
      expect(sitemapIndexEntries(many)).toHaveLength(POST_SITEMAPS + 2);
    } finally {
      console.error = err;
    }
  });
});

describe("localizedEntries", () => {
  it("one entry per locale with hreflang alternates, escaped URLs and images", () => {
    const entries = localizedEntries("/players/a&b", ["ru", "en"], { lastModified: "2026-12-01", priority: 0.7, images: ["https://x/a.jpg?w=1&h=2"] });
    expect(entries).toHaveLength(2);
    expect(entries[0].url).toMatch(/\/ru\/players\/a&amp;b$/);
    expect(entries[1].url).toMatch(/\/en\/players\/a&amp;b$/);
    expect(entries[0].alternates!.languages).toEqual({
      ru: entries[0].url,
      en: entries[1].url,
      "x-default": entries[1].url,
    });
    expect(entries[1].alternates).toEqual(entries[0].alternates);
    expect(entries[0].images).toEqual(["https://x/a.jpg?w=1&amp;h=2"]);
    expect(entries[0]).toMatchObject({ lastModified: "2026-12-01", priority: 0.7 });
  });
  it("no alternates for a single-language page", () => {
    const [only] = localizedEntries("/posts/x", ["ru"]);
    expect(only.alternates).toBeUndefined();
  });
});

describe("postEntries", () => {
  it("a translated post: RU + EN with hreflang, lastmod = updatedAt, image", () => {
    const entries = postEntries({ ...post, image: "https://cdn/x.jpg" });
    expect(entries.map((e) => e.url).sort()).toEqual([absoluteUrl("/posts/a-b", "en"), absoluteUrl("/posts/a-b", "ru")].sort());
    expect(entries[0]).toMatchObject({ lastModified: post.updatedAt, images: ["https://cdn/x.jpg"], changeFrequency: "monthly" });
    expect(Object.keys(entries[0].alternates!.languages!).sort()).toEqual(["en", "ru", "x-default"]);
  });
  it("an untranslated post: RU only, no hreflang, no image", () => {
    const entries = postEntries({ ...post, hasEn: false });
    expect(entries.map((e) => e.url)).toEqual([absoluteUrl("/posts/a-b", "ru")]);
    expect(entries[0].alternates).toBeUndefined();
    expect(entries[0].images).toBeUndefined();
  });
});

describe("pagesEntries", () => {
  it("static sections in both languages plus festivals and players with lastmod and images", () => {
    const entries = pagesEntries(
      [{ slug: "ivey", updatedAt: "2026-11-01", photoUrl: "https://cdn/p.jpg" }],
      [{ slug: "wsop", updatedAt: "2026-10-01", coverUrl: null }],
      [],
    );
    // home, players, players/all, events, streams, partners, shop, shop/profile, achievements, 1 festival, 1 player — each in 2 languages (learn has its own sitemap)
    expect(entries).toHaveLength(22);
    const player = entries.find((e) => e.url.endsWith("/players/ivey"))!;
    expect(player).toMatchObject({ lastModified: "2026-11-01", images: ["https://cdn/p.jpg"] });
    const fest = entries.find((e) => e.url.endsWith("/events/wsop"))!;
    expect(fest.lastModified).toBe("2026-10-01");
    expect(fest.images).toBeUndefined();
  });
  it("stream pages: both languages with hreflang, daily, priority 0.4, no lastmod", () => {
    const entries = pagesEntries([], [], [{ slug: "twitch-spraggy" }]);
    const stream = entries.filter((e) => e.url.endsWith("/streams/twitch-spraggy"));
    expect(stream.map((e) => e.url).sort()).toEqual([absoluteUrl("/streams/twitch-spraggy", "en"), absoluteUrl("/streams/twitch-spraggy", "ru")].sort());
    for (const e of stream) {
      expect(e).toMatchObject({ changeFrequency: "daily", priority: 0.4 });
      expect(e.lastModified).toBeUndefined();
      expect(Object.keys(e.alternates!.languages!).sort()).toEqual(["en", "ru", "x-default"]);
    }
  });
});

describe("learnEntries", () => {
  it("hub, quizzes, glossary, every page and every term in both languages", () => {
    const urls = learnEntries(["omaha", "hand-rankings"], ["gutshot"]).map((e) => e.url);
    const quizzes = ["/learn/quiz", "/learn/quiz/holdem", "/learn/quiz/omaha", "/learn/quiz/short-deck", "/learn/quiz/razz", "/learn/quiz/stud", "/learn/quiz/omaha-hi-lo"];
    for (const path of ["/learn", ...quizzes, "/learn/glossary", "/learn/omaha", "/learn/hand-rankings", "/learn/glossary/gutshot"]) {
      expect(urls).toContain(absoluteUrl(path, "ru"));
      expect(urls).toContain(absoluteUrl(path, "en"));
    }
    expect(urls).toHaveLength(30); // + 3 tools × 2 locales
  });
  it("strategy hub and articles", () => {
    const urls = learnEntries([], [], {}, undefined, undefined, [{ slug: "positions", updated: "2026-12-18" }]).map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/learn/strategy"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/learn/strategy/positions"))).toBe(true);
  });
  it("no strategy hub without articles (it 404s)", () => {
    expect(learnEntries([]).some((e) => e.url.includes("/learn/strategy"))).toBe(false);
  });
  it("lists every tool in every locale with TOOLS_UPDATED", () => {
    const e = learnEntries(["omaha"]);
    for (const path of ["/learn/tools/equity", "/learn/tools/icm", "/learn/tools/ranges"]) {
      expect(e.filter((x) => x.url.endsWith(path))).toHaveLength(2);
      expect(e.find((x) => x.url === absoluteUrl(path, "en"))!.lastModified).toBe(TOOLS_UPDATED);
    }
  });
  it("lastmod: each page's own date, the latest one on the hub, one fixed date for the glossary, the quiz its own", () => {
    const e = learnEntries(["omaha", "razz"], ["gutshot"], { omaha: "2026-12-01", razz: "2026-12-11" }, "2026-11-30", "2026-12-05");
    const at = (path: string) => e.find((x) => x.url === absoluteUrl(path, "en"))!.lastModified;
    expect(at("/learn/omaha")).toBe("2026-12-01");
    expect(at("/learn")).toBe("2026-12-11");
    expect(at("/learn/glossary")).toBe("2026-11-30");
    expect(at("/learn/glossary/gutshot")).toBe("2026-11-30");
    expect(at("/learn/quiz")).toBe("2026-12-05");
    expect(at("/learn/quiz/razz")).toBe("2026-12-05");
    expect(learnEntries(["omaha"]).find((x) => x.url.endsWith("/learn/quiz"))!.lastModified).toBeUndefined();
  });
  it("learnSitemap lists the registered pages and terms with lastmod and never touches the API", async () => {
    const e = await learnSitemap();
    const urls = e.map((x) => x.url);
    expect(urls).toContain(absoluteUrl("/learn/texas-holdem", "ru"));
    expect(urls).toContain(absoluteUrl("/learn/glossary/gutshot", "en"));
    expect(e.find((x) => x.url === absoluteUrl("/learn/badugi", "ru"))!.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(pagesEntries([], []).some((x) => x.url.includes("/learn"))).toBe(false);
    expect(e.find((x) => x.url === absoluteUrl("/learn/quiz", "ru"))!.lastModified).toBe(QUIZ_UPDATED);
    expect(e.find((x) => x.url === absoluteUrl("/learn/quiz/omaha", "en"))!.lastModified).toBe(QUIZ_UPDATED);
  });
  it("learnLastModified is the latest learn date and never in the future", async () => {
    const d = await learnLastModified();
    expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(d! >= QUIZ_UPDATED).toBe(true);
    expect(new Date(d!).getTime()).toBeLessThanOrEqual(Date.now());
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

describe("learnVideoEntries", () => {
  const v = (slug: string, lang: "ru" | "en") => ({ slug, lang, updatedAt: "2026-12-23T10:00:00.000Z", posterUrl: "https://cdn/p.jpg" });
  it("a pair gets hreflang, a single one does not; the list only in languages that have videos", () => {
    const e = learnVideoEntries([v("a", "ru"), v("a", "en"), v("b", "ru")]);
    expect(e.filter((x) => x.url.endsWith("/learn/videos/a"))).toHaveLength(2);
    const b = e.filter((x) => x.url.endsWith("/learn/videos/b"));
    expect(b).toEqual([expect.objectContaining({ url: absoluteUrl("/learn/videos/b", "ru"), images: ["https://cdn/p.jpg"] })]);
    expect(b[0].alternates).toBeUndefined();
    expect(learnVideoEntries([v("b", "ru")]).map((x) => x.url)).toEqual([absoluteUrl("/learn/videos", "ru"), absoluteUrl("/learn/videos/b", "ru")]);
    expect(learnVideoEntries([])).toEqual([]);
  });
});
