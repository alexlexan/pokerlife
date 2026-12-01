import { describe, it, expect } from "vitest";
import { mergeSeen, normalizeUrl, SEEN_CAP } from "./seen";

describe("normalizeUrl", () => {
  it("drops hash, utm params and trailing slash, lowercases host", () => {
    expect(normalizeUrl("https://WWW.CardPlayer.com/poker-news/1/?utm_source=x&id=5#top")).toBe("https://www.cardplayer.com/poker-news/1?id=5");
  });
  it("throws on non-http input", () => {
    expect(() => normalizeUrl("javascript:alert(1)")).toThrow("not an http(s) URL");
  });
});

describe("mergeSeen", () => {
  it("keeps up to 2000 URLs per site", () => {
    expect(SEEN_CAP).toBe(2000);
  });
  it("appends new normalized URLs, keeps order, skips duplicates", () => {
    expect(mergeSeen(["https://a.com/1"], ["https://a.com/1/", "https://a.com/2"])).toEqual(["https://a.com/1", "https://a.com/2"]);
  });
  it("keeps only the newest SEEN_CAP entries", () => {
    const many = Array.from({ length: SEEN_CAP + 5 }, (_, i) => `https://a.com/${i}`);
    const out = mergeSeen([], many);
    expect(out).toHaveLength(SEEN_CAP);
    expect(out[0]).toBe("https://a.com/5");
  });
});
