import { describe, it, expect } from "vitest";
import { mergeSeen, normalizeUrl, SEEN_CAP, filterUnseen } from "./seen";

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

describe("filterUnseen", () => {
  const seen = ["https://www.cardplayer.com/poker-news/1", "https://a.com/x?id=5"];
  it("returns only unseen URLs, comparing the same way scout mark stores them", () => {
    expect(filterUnseen(seen, [
      "https://WWW.CardPlayer.com/poker-news/1/#top", "https://a.com/x/?id=5&utm_source=tg", "https://a.com/new", "https://a.com/new/",
    ])).toEqual({ unseen: ["https://a.com/new"], invalid: [] });
  });
  it("matches legacy seen entries that were stored before normalization", () => {
    expect(filterUnseen(["https://B.com/old/"], ["https://b.com/old"]).unseen).toEqual([]);
  });
  it("lists invalid input separately instead of failing the whole check", () => {
    expect(filterUnseen([], ["javascript:alert(1)", "https://a.com/1"])).toEqual({ unseen: ["https://a.com/1"], invalid: ["javascript:alert(1)"] });
  });
});
