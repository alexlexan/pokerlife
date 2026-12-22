import { describe, it, expect } from "vitest";
import { commentCountDelta, excerpt, parseIds, parseLang, toPostDetail, toPostSummary } from "./postDto";

describe("excerpt", () => {
  it("is null for empty text", () => {
    expect(excerpt(null)).toBeNull();
    expect(excerpt("  \n ")).toBeNull();
  });

  it("keeps short text, line by line, without markdown", () => {
    expect(excerpt("# Заголовок\n\n**Жирный** и _курсив_, [ссылка](https://x.y)\n![фото](https://x/p.jpg)\n- пункт\n> цитата")).toBe(
      "Заголовок\nЖирный и курсив, ссылка\nпункт\nцитата",
    );
  });

  it("cuts long text on a word boundary with an ellipsis", () => {
    const text = "слово ".repeat(100);
    const out = excerpt(text, 40)!;
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(41);
    expect(out.slice(0, -1)).toBe("слово слово слово слово слово слово");
  });

  it("never leaves half a markdown link or emphasis", () => {
    const text = `Начало **очень важного** текста и [длинная ссылка на источник](https://example.com/${"a".repeat(300)}) хвост`;
    const out = excerpt(text, 50)!;
    expect(out).not.toMatch(/[[\]()*]/);
    expect(out).not.toContain("https://");
  });

  it("drops trailing punctuation before the ellipsis", () => {
    expect(excerpt("один, два, три, четыре, пять", 16)).toBe("один, два, три…");
  });

  it("hard-cuts a single endless word", () => {
    expect(excerpt("a".repeat(50), 10)).toBe(`${"a".repeat(10)}…`);
  });
});

describe("commentCountDelta", () => {
  it("counts only visible comments", () => {
    expect(commentCountDelta(null, "VISIBLE")).toBe(1);
    expect(commentCountDelta("VISIBLE", null)).toBe(-1);
    expect(commentCountDelta("HIDDEN", null)).toBe(0);
    expect(commentCountDelta("VISIBLE", "HIDDEN")).toBe(-1);
    expect(commentCountDelta("HIDDEN", "VISIBLE")).toBe(1);
    expect(commentCountDelta("HIDDEN", "HIDDEN")).toBe(0);
    expect(commentCountDelta("VISIBLE", "VISIBLE")).toBe(0);
  });
});

describe("parseLang / parseIds", () => {
  it("accepts only ru|en", () => {
    expect(parseLang("en")).toBe("en");
    expect(parseLang(["ru"])).toBe("ru");
    expect(parseLang("de")).toBeUndefined();
    expect(parseLang(undefined)).toBeUndefined();
  });
  it("splits, dedupes and caps ids", () => {
    expect(parseIds("a,b,,a, c", 10)).toEqual(["a", "b", "c"]);
    expect(parseIds(["a,b", "c"], 2)).toEqual(["a", "b"]);
    expect(parseIds(undefined, 10)).toEqual([]);
  });
});

const author = { id: "p1", slug: "p", nameEn: "P", nameRu: null, photoUrl: null };
const row = {
  id: "1",
  slug: "s",
  category: "LIFE",
  origin: "TG",
  title: null,
  titleEn: null,
  text: "Первая строка\nВторая",
  textEn: "First line\nSecond",
  mediaUrls: [],
  createdAt: new Date("2026-11-01T00:00:00Z"),
  likeCount: 3,
  commentCount: 2,
  player: author,
  mediaSource: null,
};

describe("toPostSummary", () => {
  it("sends excerpts instead of the full text, counters from the columns", () => {
    const s = toPostSummary(row);
    expect(s).toMatchObject({ excerpt: "Первая строка\nВторая", excerptEn: "First line\nSecond", likeCount: 3, commentsCount: 2, player: author });
    expect(s).not.toHaveProperty("text");
    expect(s).not.toHaveProperty("textEn");
    expect(s).not.toHaveProperty("commentCount");
    expect(s).not.toHaveProperty("likedByMe");
    expect(s).not.toHaveProperty("players");
  });
  it("with a language sends only that excerpt (falling back to the original)", () => {
    expect(toPostSummary(row, "en")).toMatchObject({ excerpt: "First line\nSecond" });
    expect(toPostSummary(row, "en")).not.toHaveProperty("excerptEn");
    expect(toPostSummary({ ...row, textEn: null }, "en").excerpt).toBe("Первая строка\nВторая");
    expect(toPostSummary(row, "ru").excerpt).toBe("Первая строка\nВторая");
  });
});

describe("toPostDetail", () => {
  it("keeps the full text, flattens players, renames the counter, adds likedByMe", () => {
    const d = toPostDetail({ ...row, players: [{ player: author }] }, true);
    expect(d).toMatchObject({ text: row.text, textEn: row.textEn, likeCount: 3, commentsCount: 2, likedByMe: true, players: [author] });
    expect(d).not.toHaveProperty("commentCount");
    expect(d.xUrl).toBeNull();
    expect(d.noindex).toBe(true); // short TG caption, no video
    expect(toPostDetail({ ...row, origin: "WEB" }, false).noindex).toBe(false);
  });

  it("links X posts (channel \"x\") to the original and never sends the TG ids", () => {
    const d = toPostDetail({ ...row, tgChannelId: "x", tgMessageId: "1866123456789012345" }, false);
    expect(d.xUrl).toBe("https://x.com/i/status/1866123456789012345");
    expect(d).not.toHaveProperty("tgChannelId");
    expect(d).not.toHaveProperty("tgMessageId");
    expect(toPostDetail({ ...row, tgChannelId: "-100123", tgMessageId: "55" }, false).xUrl).toBeNull();
    expect(toPostDetail({ ...row, tgChannelId: "x", tgMessageId: "abc" }, false).xUrl).toBeNull();
  });
});
