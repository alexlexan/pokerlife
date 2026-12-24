import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGE_MAX, newsMessage, type NewsPost } from "./message";

const post = (o: Partial<NewsPost> = {}): NewsPost => ({
  slug: "x", title: "Заголовок", titleEn: "Title", text: "Один.\n\nДва.", textEn: "One.\n\nTwo.",
  mediaUrls: ["https://cdn/a.jpg"], mediaHiddenEn: [], imageCredit: "wpt.com", ...o,
});
const visible = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

beforeEach(() => vi.stubEnv("FRONTEND_URL", "https://poker-loop.com"));
afterEach(() => vi.unstubAllEnvs());

describe("newsMessage", () => {
  it("builds the full post in each language", () => {
    expect(newsMessage(post(), "ru")).toEqual({
      html: '<b>Заголовок</b>\n\nОдин.\n\nДва.\n\nФото: wpt.com\n<a href="https://poker-loop.com/ru/posts/x?utm_source=telegram&amp;utm_medium=social&amp;utm_campaign=news_ru">PokerLoop</a>',
      image: "https://cdn/a.jpg",
    });
    expect(newsMessage(post(), "en")?.html).toBe(
      '<b>Title</b>\n\nOne.\n\nTwo.\n\nPhoto: wpt.com\n<a href="https://poker-loop.com/en/posts/x?utm_source=telegram&amp;utm_medium=social&amp;utm_campaign=news_en">PokerLoop</a>',
    );
  });

  it("is null without a title or text in the language", () => {
    expect(newsMessage(post({ textEn: null }), "en")).toBeNull();
    expect(newsMessage(post({ title: " " }), "ru")).toBeNull();
  });

  it("escapes HTML", () => {
    expect(newsMessage(post({ title: "A <b> & B" }), "ru")?.html).toContain("<b>A &lt;b&gt; &amp; B</b>");
  });

  it("skips videos and, in English, images with Russian text (no image = no credit)", () => {
    const p = post({ mediaUrls: ["https://cdn/v.mp4", "https://cdn/a.jpg"], mediaHiddenEn: ["https://cdn/a.jpg"] });
    expect(newsMessage(p, "ru")?.image).toBe("https://cdn/a.jpg");
    expect(newsMessage(p, "en")?.image).toBeNull();
    expect(newsMessage(p, "en")?.html).not.toContain("Photo");
  });

  it("keeps a too long text within the limit, cut after a whole paragraph", () => {
    const text = Array.from({ length: 60 }, (_, i) => `${i} ${"a&".repeat(50)}`).join("\n\n");
    const out = visible(newsMessage(post({ text }), "ru")!.html);
    expect(out.length).toBeLessThanOrEqual(MESSAGE_MAX);
    expect(out.length).toBeGreaterThan(MESSAGE_MAX - 200);
    expect(out).toContain("a&\n\n…\n\nФото");
    const one = visible(newsMessage(post({ text: "word ".repeat(2000) }), "ru")!.html);
    expect(one.length).toBeLessThanOrEqual(MESSAGE_MAX);
    expect(one).toContain("word…");
  });
});
