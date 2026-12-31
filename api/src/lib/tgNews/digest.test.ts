import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { digestMessage, isReady, orderNews, visibleLength, type DigestPost } from "./digest";

const post = (slug: string, o: Partial<DigestPost> = {}): DigestPost => ({
  id: slug, slug, title: `Заголовок ${slug}`, titleEn: `Title ${slug}`, text: "Текст", textEn: "Text",
  brief: `Абзац ${slug}.`, briefEn: `Brief ${slug}.`, priority: 3, mediaUrls: [`https://cdn/${slug}.jpg`], mediaHiddenEn: [],
  insertedAt: new Date("2026-12-31T00:00:00Z"), ...o,
});
const many = (n: number, o: Partial<DigestPost> = {}) => Array.from({ length: n }, (_, i) => post(`p${i}`, o));

beforeEach(() => vi.stubEnv("FRONTEND_URL", "https://poker-loop.com"));
afterEach(() => vi.unstubAllEnvs());

describe("digestMessage", () => {
  it("builds the digest in each language", () => {
    expect(digestMessage([post("a"), post("b")], "ru", "morning")).toEqual({
      html: "<b>Покер к утру: главное</b>"
        + '\n\n<b>Заголовок a</b>\nАбзац a. <a href="https://poker-loop.com/ru/posts/a">Читать →</a>'
        + '\n\n<b>Заголовок b</b>\nАбзац b. <a href="https://poker-loop.com/ru/posts/b">Читать →</a>',
      image: "https://cdn/a.jpg",
      used: 2,
    });
    expect(digestMessage([post("a")], "en", "evening")?.html).toBe(
      '<b>Poker today: top stories</b>\n\n<b>Title a</b>\nBrief a. <a href="https://poker-loop.com/en/posts/a">Read →</a>');
  });

  it("shows a post without a paragraph as its title and link", () => {
    expect(digestMessage([post("a", { brief: null })], "ru", "evening")?.html).toContain('<b>Заголовок a</b>\n<a href=');
  });

  it("lists the 7th and later as title links", () => {
    const html = digestMessage(many(8), "ru", "morning")!.html;
    expect(html).toContain("<b>Заголовок p5</b>");
    expect(html).toContain('<b>Ещё</b>\n• <a href="https://poker-loop.com/ru/posts/p6">Заголовок p6</a>\n• <a href="https://poker-loop.com/ru/posts/p7">Заголовок p7</a>');
    expect(html).not.toContain("Абзац p6.");
  });

  it("escapes HTML", () => {
    expect(digestMessage([post("a", { title: "A <b> & B", brief: "1 < 2" })], "ru", "morning")!.html).toContain("<b>A &lt;b&gt; &amp; B</b>\n1 &lt; 2 ");
  });

  it("takes the first usable image: no videos, in English none with Russian text", () => {
    const posts = [post("v", { mediaUrls: ["https://cdn/v.mp4"] }), post("a", { mediaHiddenEn: ["https://cdn/a.jpg"] }), post("b")];
    expect(digestMessage(posts, "ru", "morning")!.image).toBe("https://cdn/a.jpg");
    expect(digestMessage(posts, "en", "morning")!.image).toBe("https://cdn/b.jpg");
  });

  it("over the limit drops paragraphs from the bottom, then title links", () => {
    const long = digestMessage(many(6, { title: "T".repeat(500), brief: "b".repeat(300) }), "ru", "morning")!;
    expect(visibleLength(long.html)).toBeLessThanOrEqual(4096);
    expect(long.used).toBe(6);
    expect(long.html.split("b".repeat(300)).length - 1).toBeLessThan(6);
    const links = digestMessage(many(60, { title: "T".repeat(100) }), "ru", "morning")!;
    expect(visibleLength(links.html)).toBeLessThanOrEqual(4096);
    expect(links.used).toBeGreaterThan(6);
    expect(links.used).toBeLessThan(60);
  });

  it("is null without news", () => expect(digestMessage([], "ru", "morning")).toBeNull());
});

describe("orderNews and isReady", () => {
  it("orders by priority (none last), then the older first", () => {
    const d = (h: number) => new Date(Date.UTC(2026, 11, 31, h));
    const posts = [post("none", { priority: null }), post("late", { priority: 1, insertedAt: d(5) }), post("low", { priority: 4 }), post("early", { priority: 1, insertedAt: d(2) })];
    expect(orderNews(posts).map((p) => p.slug)).toEqual(["early", "late", "low", "none"]);
  });

  it("is ready with a title and a text in the language", () => {
    expect(isReady(post("a", { textEn: null }), "en")).toBe(false);
    expect(isReady(post("a", { textEn: null }), "ru")).toBe(true);
    expect(isReady(post("a", { title: " " }), "ru")).toBe(false);
  });
});
