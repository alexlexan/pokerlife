import { describe, it, expect } from "vitest";
import { THIN_TEXT, chunkIndex, isThinPost, parseLimit, parseSince, toSitemapItem } from "./sitemap";

const d = (s: string) => new Date(s);

describe("toSitemapItem", () => {
  it("keeps only what a sitemap needs", () => {
    expect(
      toSitemapItem({
        slug: "a",
        createdAt: d("2026-11-01T00:00:00Z"),
        updatedAt: d("2026-11-02T00:00:00Z"),
        textEn: "  ",
        mediaUrls: ["https://x/v.mp4", "https://x/p.jpg"],
      }),
    ).toEqual({
      slug: "a",
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-02T00:00:00.000Z",
      hasEn: false,
      image: "https://x/p.jpg",
    });
  });
  it("adds titles for the news sitemap", () => {
    const item = toSitemapItem({
      slug: "a",
      createdAt: d("2026-11-01T00:00:00Z"),
      updatedAt: d("2026-11-01T00:00:00Z"),
      textEn: "en",
      mediaUrls: [],
      title: "T",
      titleEn: null,
    });
    expect(item).toMatchObject({ hasEn: true, image: null, title: "T", titleEn: null });
  });
});

describe("parseLimit", () => {
  it("defaults and clamps to the chunk size", () => {
    expect(parseLimit(undefined)).toBe(5000);
    expect(parseLimit("10")).toBe(10);
    expect(parseLimit("99999")).toBe(5000);
    expect(parseLimit("-1")).toBe(5000);
  });
});

describe("parseSince", () => {
  const now = Date.parse("2026-12-01T12:00:00Z");
  it("clamps to 48 h", () => {
    expect(parseSince("2020-01-01", now)?.toISOString()).toBe("2026-11-29T12:00:00.000Z");
    expect(parseSince("2026-12-01T00:00:00Z", now)?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
  it("ignores junk", () => {
    expect(parseSince(undefined, now)).toBeNull();
    expect(parseSince("nope", now)).toBeNull();
    expect(parseSince(["x"], now)).toBeNull();
  });
});

describe("chunkIndex", () => {
  it("turns chunk aggregates into exclusive cursors", () => {
    expect(
      chunkIndex([
        { chunk: 1, lastId: "c9", lastModified: d("2026-11-03T00:00:00Z") },
        { chunk: 0, lastId: "b5", lastModified: d("2026-11-05T00:00:00Z") },
      ]),
    ).toEqual([
      { cursor: null, lastModified: "2026-11-05T00:00:00.000Z" },
      { cursor: "b5", lastModified: "2026-11-03T00:00:00.000Z" },
    ]);
  });
});

describe("isThinPost", () => {
  const short = "6-2, начинаю разбираться";
  it("a short TG caption without video is thin", () => {
    expect(isThinPost({ origin: "TG", text: short, mediaUrls: [] })).toBe(true);
    expect(isThinPost({ origin: "TG", text: null, mediaUrls: ["https://x/p.jpg"] })).toBe(true);
  });
  it("a TG post with a video, a long TG post and our own articles are not", () => {
    expect(isThinPost({ origin: "TG", text: short, mediaUrls: ["https://x/v.mp4"] })).toBe(false);
    expect(isThinPost({ origin: "TG", text: "а".repeat(THIN_TEXT), mediaUrls: [] })).toBe(false);
    expect(isThinPost({ origin: "WEB", text: short, mediaUrls: [] })).toBe(false);
    expect(isThinPost({ origin: "DATA", text: short, mediaUrls: [] })).toBe(false);
  });
});
