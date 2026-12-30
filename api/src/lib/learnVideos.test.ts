import { describe, expect, it } from "vitest";
import { parseLearnVideo, pickRelated, videoStateError } from "./learnVideos";

const url = (n: string) => `https://life-ynoig.cdn.europe.novps.app/assets/learn/a/ru/${n}`;
const full = {
  slug: "final-table", lang: "ru", kind: "TOURNAMENT", title: "Финалка", description: "Текст",
  url1080: url("1-1080.mp4"), url720: url("1-720.mp4"), posterUrl: url("p.jpg"), durationSec: 600, width: 1920, height: 1080,
};

describe("parseLearnVideo", () => {
  it("takes a full body; links and chapters pass through", () => {
    const r = parseLearnVideo({ ...full, chapters: [{ t: 0, title: " Начало " }, { t: 60, title: "Баббл" }], links: ["/learn/strategy/positions"] }, "create");
    expect(r).toEqual({ data: { ...full, chapters: [{ t: 0, title: "Начало" }, { t: 60, title: "Баббл" }], links: ["/learn/strategy/positions"] } });
  });
  it.each([
    [{ slug: "Final Table" }, /slug/],
    [{ slug: "sitemap" }, /reserved/],
    [{ lang: "de" }, /lang/],
    [{ kind: "OTHER" }, /kind/],
    [{ title: "  " }, /title/],
    [{ posterUrl: "https://evil.com/p.jpg" }, /posterUrl/],
    [{ durationSec: 0 }, /durationSec/],
    [{ links: ["https://evil.com"] }, /links/],
    [{ links: ["/learn/../admin"] }, /links/],
    [{ authorLinks: ["javascript:alert(1)"] }, /authorLinks/],
    [{ authorLinks: ["http://t.me/a"] }, /authorLinks/],
    [{ authorLinks: ["https://t.me@evil.com"] }, /authorLinks/],
    [{ authorLinks: ["t.me/a"] }, /authorLinks/],
    [{ recordedAt: "май 2025" }, /recordedAt/],
    [{ recordedAt: null }, /recordedAt/],
    [{ chapters: [{ t: 60, title: "b" }, { t: 60, title: "c" }] }, /chapters/],
    [{ chapters: [{ t: 1.5, title: "b" }] }, /chapters/],
    [{ chapters: "x" }, /chapters/],
    [{ chapters: [{ t: 60, title: "b" }, { t: 5, title: "c" }] }, /chapters/],
    [{ chapters: [null] }, /chapters/],
    [{ chapters: [{ t: -1, title: "b" }] }, /chapters/],
    [{ chapters: [{ t: 0, title: " " }] }, /chapters/],
    [{ width: 0 }, /width/],
    [{ height: 0 }, /height/],
    [{ description: " " }, /description/],
  ])("refuses %j", (over, message) => {
    const r = parseLearnVideo({ ...full, ...over }, "create");
    expect("error" in r && r.error).toMatch(message);
  });
  it.each(["create", "update"] as const)("%s refuses unknown keys by name, so a typo does not look like success", (mode) => {
    const body = mode === "create" ? full : { hidden: true };
    const r = parseLearnVideo({ ...body, hiden: false, url_720: "x" }, mode);
    expect("error" in r && r.error).toMatch(/^unknown keys "hiden", "url_720"; allowed keys: slug, .*chapters, festivalSlug, playerSlugs$/);
  });
  it("takes the author and their pages; an empty name clears it", () => {
    const author = { authorName: " Автор ", authorLinks: ["https://t.me/a", "https://www.youtube.com/@a"] };
    expect(parseLearnVideo(author, "update")).toEqual({ data: { ...author, authorName: "Автор" } });
    expect(parseLearnVideo({ authorName: " ", authorLinks: null }, "update")).toEqual({ data: { authorName: null, authorLinks: [] } });
  });
  it("takes the date of the recording", () => {
    expect(parseLearnVideo({ recordedAt: "2025-05-17" }, "update")).toEqual({ data: { recordedAt: new Date("2025-05-17") } });
  });
  it("takes festivalSlug and playerSlugs: the route resolves them", () => {
    expect(parseLearnVideo({ festivalSlug: "wsop", playerSlugs: [] }, "update")).toEqual({ data: {} });
  });
  it("create needs every required field, update takes any subset but not slug or lang", () => {
    const { title: _title, ...noTitle } = full;
    expect(parseLearnVideo(noTitle, "create")).toEqual({ error: "title is required" });
    expect(parseLearnVideo({ hidden: false }, "update")).toEqual({ data: { hidden: false } });
    expect(parseLearnVideo({ slug: "other" }, "update")).toEqual({ error: "slug and lang cannot be changed" });
    expect(parseLearnVideo({ title: null }, "update")).toEqual({ error: "title cannot be null" });
    expect(parseLearnVideo({ lang: "en" }, "update")).toEqual({ error: "slug and lang cannot be changed" });
    expect(parseLearnVideo({ hidden: null }, "update")).toEqual({ error: "hidden cannot be null" });
    expect(parseLearnVideo({ chapters: null }, "update")).toEqual({ data: { chapters: [] } });
  });
  it("create ignores hidden: a new video always starts hidden", () => {
    expect(parseLearnVideo({ ...full, hidden: false }, "create")).toEqual({ data: full });
  });
});

describe("videoStateError", () => {
  const ok = { url1080: "a", url720: null, durationSec: 100, chapters: [{ t: 99, title: "x" }] };
  it("wants a file and chapters inside the video", () => {
    expect(videoStateError(ok)).toBeNull();
    expect(videoStateError({ ...ok, url1080: null })).toMatch(/url1080 or url720/);
    expect(videoStateError({ ...ok, durationSec: 99 })).toMatch(/chapters/);
  });
  it("author links need a name", () => {
    expect(videoStateError({ ...ok, authorName: null, authorLinks: ["https://t.me/a"] })).toMatch(/authorName/);
    expect(videoStateError({ ...ok, authorName: "Автор", authorLinks: ["https://t.me/a"] })).toBeNull();
  });
});

describe("pickRelated", () => {
  it("the same kind first, order kept, four at most", () => {
    const v = (slug: string, kind: string) => ({ slug, kind });
    const rows = [v("a", "HAND"), v("b", "THEORY"), v("c", "HAND"), v("d", "THEORY"), v("e", "DEEP_RUN")];
    expect(pickRelated(rows, "THEORY").map((r) => r.slug)).toEqual(["b", "d", "a", "c"]);
  });
});
