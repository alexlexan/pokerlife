// api/src/lib/agentPost.test.ts
import { describe, it, expect } from "vitest";
import { parsePostBody, publishedOnUpsert, parsePostEdit, missingEnWhere, checkEditForPost, hideEnAfterEdit } from "./agentPost";

describe("parsePostBody", () => {
  it("TG headline decision: untitled clears title/titleEn; a TG title marks the post titled", () => {
    const base = { notionPageId: "p1", origin: "TG", text: "x", category: "LIFE" };
    const none = parsePostBody({ ...base, untitled: true }, "create");
    expect("data" in none && none.data).toMatchObject({ untitled: true, title: null, titleEn: null });
    const titled = parsePostBody({ ...base, title: "Злотников подписал команду", titleEn: "Zlotnikov signs a team" }, "create");
    expect("data" in titled && titled.data).toMatchObject({ untitled: false, title: "Злотников подписал команду" });
    const legacy = parsePostBody(base, "create");
    expect("data" in legacy && legacy.data.untitled).toBeUndefined();
    expect(parsePostBody({ ...base, untitled: true, title: "T" }, "create")).toEqual({ error: expect.stringContaining("cannot have title") });
    expect(parsePostBody({ ...base, origin: "WEB", title: "T", untitled: true }, "create")).toEqual({ error: "only TG posts can be untitled" });
    expect(parsePostBody({ ...base, title: " " }, "create")).toEqual({ error: expect.stringContaining("title cannot be empty") });
  });

  it("requires notionPageId on create", () => {
    expect(parsePostBody({ text: "x" }, "create")).toEqual({ error: "notionPageId is required" });
  });

  it("requires a title for WEB posts", () => {
    expect(parsePostBody({ notionPageId: "p1", origin: "WEB", text: "x", category: "EVENTS" }, "create")).toEqual({
      error: "title is required for WEB and DATA posts",
    });
  });

  it("splits scalar fields from relation slugs", () => {
    const r = parsePostBody(
      {
        notionPageId: "p1",
        origin: "WEB",
        title: "Заголовок",
        titleEn: "Title",
        text: "текст",
        textEn: "text",
        category: "EVENTS",
        mediaUrls: ["https://life-ynoig.cdn.europe.novps.app/x.jpg"],
        sourceUrls: ["https://cardplayer.com/a"],
        imageCredit: "Фото: Triton",
        playerSlugs: ["kuznetsov", "voskoboinikov"],
        festivalSlug: "triton-cyprus-2026",
        date: "2026-11-29T10:00:00Z",
      },
      "create",
    );
    expect(r).toEqual({
      data: {
        notionPageId: "p1",
        origin: "WEB",
        title: "Заголовок",
        titleEn: "Title",
        text: "текст",
        textEn: "text",
        category: "EVENTS",
        mediaUrls: ["https://life-ynoig.cdn.europe.novps.app/x.jpg"],
        sourceUrls: ["https://cardplayer.com/a"],
        imageCredit: "Фото: Triton",
      },
      refs: { playerSlugs: ["kuznetsov", "voskoboinikov"], festivalSlug: "triton-cyprus-2026" },
      date: new Date("2026-11-29T10:00:00Z"),
      tg: null,
    });
  });

  it("keeps TG ids for TG posts", () => {
    const r = parsePostBody(
      { notionPageId: "p2", origin: "TG", text: "hi", category: "LIFE", tgChannelId: "123", tgMessageId: "45", mainPlayerSlug: "inner" },
      "create",
    );
    expect("data" in r && r.tg).toEqual({ tgChannelId: "123", tgMessageId: "45" });
    expect("data" in r && r.refs).toEqual({ mainPlayerSlug: "inner" });
  });

  it("rejects an unknown category", () => {
    expect(parsePostBody({ notionPageId: "p", category: "NEWS" }, "create")).toEqual({
      error: "category must be one of EVENTS, EDUCATION, HIGHLIGHTS, OFFLINE, LIFE, ANALYSIS",
    });
  });

  it("allows partial updates with published flag", () => {
    expect(parsePostBody({ published: false }, "update")).toEqual({ data: { published: false }, refs: {}, date: null, tg: null });
  });

  it.each(["notionPageId", "origin", "category", "published"])("rejects null %s", (f) => {
    for (const mode of ["create", "update"] as const) {
      expect(parsePostBody({ notionPageId: "p1", [f]: null }, mode)).toEqual({ error: `${f} cannot be null` });
    }
  });

  it("makes origin immutable and title non-clearable on update", () => {
    expect(parsePostBody({ origin: "WEB" }, "update")).toEqual({ error: "origin cannot be changed" });
    expect(parsePostBody({ title: null }, "update")).toEqual({ error: "title cannot be cleared" });
    expect(parsePostBody({ untitled: true }, "update")).toEqual({ error: expect.stringContaining("untitled is set on publish") });
    expect("data" in parsePostBody({ title: "x" }, "update")).toBe(true);
  });

  it("requires tgChannelId and tgMessageId together", () => {
    expect(parsePostBody({ notionPageId: "p1", tgChannelId: "1" }, "create")).toEqual({ error: "tgChannelId and tgMessageId go together" });
    expect(parsePostBody({ tgMessageId: "1" }, "update")).toEqual({ error: "tgChannelId and tgMessageId go together" });
  });
});

describe("parsePostBody URL lists", () => {
  it("media must live on our CDN (like every other media field)", () => {
    for (const bad of ["https://evil.example/x.jpg", "http://life-ynoig.cdn.europe.novps.app/x.jpg"]) {
      expect(parsePostBody({ mediaUrls: [bad] }, "update")).toMatchObject({
        error: expect.stringMatching(/^mediaUrls must be an https URL on our media CDN/),
      });
    }
  });

  it("rejects empty or non-http media and source URLs", () => {
    expect(parsePostBody({ mediaUrls: [""] }, "update")).toMatchObject({ error: expect.stringMatching(/^mediaUrls must be an https URL on our media CDN/) });
    expect(parsePostBody({ sourceUrls: ["javascript:alert(1)"] }, "update")).toEqual({
      error: 'sourceUrls must contain only http(s) URLs, got "javascript:alert(1)"',
    });
    expect("data" in parsePostBody({ mediaUrls: ["https://life-ynoig.cdn.europe.novps.app/x.jpg"], sourceUrls: [] }, "update")).toBe(true);
  });
});

describe("publishedOnUpsert", () => {
  it("new posts are published unless told otherwise", () => {
    expect(publishedOnUpsert(undefined, null)).toBe(true);
    expect(publishedOnUpsert(false, null)).toBe(false);
  });
  it("an existing post keeps its visibility unless published is passed", () => {
    expect(publishedOnUpsert(undefined, { published: false })).toBe(false);
    expect(publishedOnUpsert(undefined, { published: true })).toBe(true);
    expect(publishedOnUpsert(true, { published: false })).toBe(true);
  });
});

describe("parsePostEdit", () => {
  it("addPlayerSlugs: additions only, deduped; never together with the whole list", () => {
    expect(parsePostEdit({ addPlayerSlugs: ["a", " b ", "a"] })).toEqual({ data: {}, refs: { addPlayerSlugs: ["a", "b"] } });
    expect(parsePostEdit({ addPlayerSlugs: [] })).toHaveProperty("error");
    expect(parsePostEdit({ addPlayerSlugs: ["a", 1] })).toHaveProperty("error");
    expect(parsePostEdit({ addPlayerSlugs: ["a"], playerSlugs: ["b"] })).toHaveProperty("error");
  });

  it("accepts text fields and players", () => {
    expect(parsePostEdit({ title: "A", textEn: "b", mainPlayerSlug: "x", playerSlugs: ["x", "y"] })).toEqual({
      data: { title: "A", textEn: "b", untitled: false }, refs: { mainPlayerSlug: "x", playerSlugs: ["x", "y"] },
    });
  });
  it("title: null = no headline (titleEn cleared too); a titleEn alone without a title is refused", () => {
    expect(parsePostEdit({ title: null })).toEqual({ data: { title: null, titleEn: null, untitled: true }, refs: {} });
    expect(parsePostEdit({ title: null, titleEn: "X" })).toEqual({ error: expect.stringContaining("titleEn needs a title") });
    expect(parsePostEdit({ titleEn: "X" })).toEqual({ data: { titleEn: "X" }, refs: {} });
  });
  it.each([["published", false], ["origin", "WEB"], ["mediaUrls", []], ["festivalSlug", "f"]])("refuses %s", (k, v) => {
    expect(parsePostEdit({ [k]: v })).toEqual({ error: expect.stringContaining(k) });
  });
  it("mediaUrls: a non-empty list of our-CDN https URLs (with imageCredit)", () => {
    const cdn = "https://life-ynoig.cdn.europe.novps.app/assets/library/x.jpg";
    expect(parsePostEdit({ mediaUrls: [cdn], imageCredit: "pokernews.com" })).toEqual({ data: { mediaUrls: [cdn], imageCredit: "pokernews.com", mediaHiddenEn: [], hideEn: false }, refs: {} });
    expect(parsePostEdit({ mediaUrls: ["https://evil.example.com/x.jpg"] })).toEqual({ error: expect.stringContaining("our media CDN") });
    expect(parsePostEdit({ mediaUrls: "x" })).toEqual({ error: expect.stringContaining("mediaUrls") });
  });

  it("mediaUrls requires a non-empty imageCredit", () => {
    const cdn = "https://life-ynoig.cdn.europe.novps.app/x.jpg";
    expect(parsePostEdit({ mediaUrls: [cdn] })).toEqual({ error: expect.stringContaining("imageCredit") });
    expect(parsePostEdit({ mediaUrls: [cdn], imageCredit: "  " })).toEqual({ error: expect.stringContaining("imageCredit") });
    expect(parsePostEdit({ mediaUrls: [cdn], imageCredit: null })).toEqual({ error: expect.stringContaining("imageCredit") });
  });

  it("posterUrl: our CDN, with a credit", () => {
    const cdn = "https://life-ynoig.cdn.europe.novps.app/x.jpg";
    expect(parsePostEdit({ posterUrl: cdn, imageCredit: "WSOP" })).toEqual({ data: { posterUrl: cdn, imageCredit: "WSOP" }, refs: {} });
    expect(parsePostEdit({ posterUrl: cdn })).toEqual({ error: expect.stringContaining("posterUrl needs") });
    expect(parsePostEdit({ posterUrl: "https://evil.example.com/x.jpg", imageCredit: "X" })).toEqual({ error: expect.stringContaining("our media CDN") });
  });

  it("publish: posterUrl on our CDN, TG only", () => {
    const cdn = "https://life-ynoig.cdn.europe.novps.app/x.jpg";
    const base = { notionPageId: "n", text: "t" };
    expect(parsePostBody({ ...base, origin: "TG", posterUrl: cdn }, "create")).toMatchObject({ data: { posterUrl: cdn } });
    expect(parsePostBody({ ...base, origin: "TG", posterUrl: "https://evil.example.com/x.jpg" }, "create")).toEqual({ error: expect.stringContaining("our media CDN") });
    expect(parsePostBody({ ...base, origin: "WEB", title: "T", posterUrl: cdn }, "create")).toEqual({ error: expect.stringContaining("only for TG") });
  });
  it("needs at least one field and a non-empty title", () => {
    expect(parsePostEdit({})).toEqual({ error: expect.stringContaining("nothing to edit") });
    expect(parsePostEdit({ title: " " })).toEqual({ error: expect.stringContaining("title") });
    expect(parsePostEdit({ text: "" })).toEqual({ error: expect.stringContaining("text") });
    expect(parsePostEdit({ text: null })).toEqual({ error: expect.stringContaining("text") });
  });
});

describe("checkEditForPost", () => {
  it("only TG posts may lose their headline", () => {
    expect(checkEditForPost({ title: null, titleEn: null, untitled: true }, { origin: "WEB", title: "T" })).toMatch(/WEB and DATA/);
    expect(checkEditForPost({ title: null, titleEn: null, untitled: true }, { origin: "TG", title: "T" })).toBeNull();
  });
  it("a TG post's own channel media is never replaced; a TG post without media or with our image may get one", () => {
    expect(checkEditForPost({ mediaUrls: ["u"] }, { origin: "TG", title: null })).toMatch(/TG post/); // media unknown → refuse
    expect(checkEditForPost({ mediaUrls: ["u"], imageCredit: "X" }, { origin: "TG", title: null, mediaUrls: ["tg"], imageCredit: null })).toMatch(/channel's own media/);
    expect(checkEditForPost({ imageCredit: "X" }, { origin: "TG", title: null, mediaUrls: ["tg"], imageCredit: "" })).toMatch(/imageCredit/);
    expect(checkEditForPost({ mediaUrls: ["u"], imageCredit: "X" }, { origin: "TG", title: null, mediaUrls: [], imageCredit: null })).toBeNull();
    expect(checkEditForPost({ mediaUrls: ["u"], imageCredit: "X" }, { origin: "TG", title: null, mediaUrls: ["ours"], imageCredit: "Doop AI" })).toBeNull();
    expect(checkEditForPost({ text: "t" }, { origin: "TG", title: null, mediaUrls: ["tg"], imageCredit: null })).toBeNull();
    expect(checkEditForPost({ mediaUrls: ["u"] }, { origin: "WEB", title: "T" })).toBeNull();
    expect(checkEditForPost({ mediaUrls: ["u"] }, { origin: "DATA", title: "T" })).toBeNull();
  });
  it("posterUrl: only a TG post whose channel media is video only; its credit may then be edited", () => {
    const video = { origin: "TG", title: null, mediaUrls: ["https://c/v.mp4"], imageCredit: null, posterUrl: null };
    expect(checkEditForPost({ posterUrl: "p", imageCredit: "X" }, video)).toBeNull();
    expect(checkEditForPost({ posterUrl: "p", imageCredit: "X" }, { ...video, mediaUrls: ["https://c/v.mp4", "https://c/a.jpg"] })).toMatch(/video only/);
    expect(checkEditForPost({ posterUrl: "p", imageCredit: "X" }, { ...video, mediaUrls: [] })).toMatch(/video only/);
    expect(checkEditForPost({ posterUrl: "p", imageCredit: "X" }, { origin: "WEB", title: "T", mediaUrls: ["https://c/v.mp4"] })).toMatch(/video only/);
    expect(checkEditForPost({ imageCredit: "Y" }, { ...video, posterUrl: "p", imageCredit: "X" })).toBeNull();
    // a video post with our cover has a credit, but its mediaUrls are still the channel's
    expect(checkEditForPost({ mediaUrls: ["u"], imageCredit: "X" }, { ...video, posterUrl: "p", imageCredit: "X" })).toMatch(/channel's own media/);
  });
  it("titleEn alone needs a post that already has a title", () => {
    expect(checkEditForPost({ titleEn: "X" }, { origin: "TG", title: null })).toMatch(/titleEn needs a title/);
    expect(checkEditForPost({ titleEn: "X" }, { origin: "TG", title: "Т" })).toBeNull();
    expect(checkEditForPost({ title: "Т", titleEn: "X", untitled: false }, { origin: "TG", title: null })).toBeNull();
  });
});

describe("missingEnWhere", () => {
  it("selects published posts with RU text and no EN text", () => {
    expect(missingEnWhere()).toEqual({
      published: true,
      text: { not: null },
      OR: [{ textEn: null }, { textEn: "" }],
    });
  });
});

describe("English version: mediaHiddenEn / hideEn", () => {
  const a = "https://life-ynoig.cdn.europe.novps.app/a.jpg";
  const b = "https://life-ynoig.cdn.europe.novps.app/b.jpg";
  const base = { notionPageId: "n1", origin: "TG", text: "t", mediaUrls: [a, b] };

  it("publish: a subset of the body's mediaUrls", () => {
    expect(parsePostBody({ ...base, mediaHiddenEn: [a, b], hideEn: true }, "create")).toMatchObject({ data: { mediaHiddenEn: [a, b], hideEn: true } });
    expect(parsePostBody({ ...base, mediaHiddenEn: [a], hideEn: true }, "create")).toEqual({ error: expect.stringContaining("every image") });
    expect(parsePostBody({ ...base, hideEn: true }, "create")).toEqual({ error: expect.stringContaining("every image") });
    expect(parsePostBody({ ...base, mediaHiddenEn: ["https://life-ynoig.cdn.europe.novps.app/c.jpg"] }, "create")).toEqual({ error: expect.stringContaining("own mediaUrls") });
    expect(parsePostBody({ notionPageId: "n1", text: "t", mediaHiddenEn: [a] }, "create")).toEqual({ error: expect.stringContaining("needs mediaUrls") });
    expect(parsePostBody({ ...base, mediaHiddenEn: [] }, "create")).toMatchObject({ data: { mediaHiddenEn: [] } });
    expect(parsePostBody({ ...base, hideEn: null }, "create")).toEqual({ error: expect.stringContaining("hideEn") });
  });

  it("edit: parses both; a new image resets the hidden list", () => {
    expect(parsePostEdit({ mediaHiddenEn: [a, a], hideEn: false })).toEqual({ data: { mediaHiddenEn: [a], hideEn: false }, refs: {} });
    expect(parsePostEdit({ mediaUrls: [a], imageCredit: "X" })).toEqual({ data: { mediaUrls: [a], imageCredit: "X", mediaHiddenEn: [], hideEn: false }, refs: {} });
    expect(parsePostEdit({ mediaHiddenEn: [] })).toEqual({ data: { mediaHiddenEn: [] }, refs: {} });
    expect(parsePostEdit({ mediaHiddenEn: "x" })).toEqual({ error: expect.stringContaining("mediaHiddenEn") });
    expect(parsePostEdit({ hideEn: "yes" })).toEqual({ error: expect.stringContaining("hideEn") });
  });

  it("edit: the hidden images must be the post's own (any origin, channel media included)", () => {
    const tg = { origin: "TG", title: null, mediaUrls: [a, b], imageCredit: null, posterUrl: null };
    expect(checkEditForPost({ mediaHiddenEn: [b] }, tg)).toBeNull();
    expect(checkEditForPost({ mediaHiddenEn: ["https://x/c.jpg"] }, tg)).toMatch(/own mediaUrls/);
    expect(checkEditForPost({ hideEn: true }, tg)).toMatch(/every image/);
    expect(checkEditForPost({ hideEn: true }, { ...tg, mediaHiddenEn: [a, b] })).toBeNull();
    expect(checkEditForPost({ hideEn: true, mediaHiddenEn: [a, b] }, tg)).toBeNull();
    expect(checkEditForPost({ hideEn: true }, { ...tg, mediaUrls: [a, "https://x/v.mp4"], mediaHiddenEn: [a] })).toBeNull();
  });

  it("a hidden list that no longer covers every image brings the post back into English lists", () => {
    const post = { mediaUrls: [a, b], mediaHiddenEn: [a, b], hideEn: true };
    expect(hideEnAfterEdit({ mediaHiddenEn: [a] }, post)).toBe(false);
    expect(hideEnAfterEdit({ mediaHiddenEn: [a, b] }, post)).toBeUndefined();
    expect(hideEnAfterEdit({ textEn: "x" }, post)).toBeUndefined();
    expect(hideEnAfterEdit({ mediaHiddenEn: [] }, { ...post, hideEn: false })).toBeUndefined();
    expect(hideEnAfterEdit({ mediaHiddenEn: [], hideEn: true }, post)).toBeUndefined();
  });
});

describe("digest fields", () => {
  const base = { notionPageId: "p1", origin: "WEB", title: "T", text: "x", category: "EVENTS" };

  it("takes brief, briefEn and priority on publish", () => {
    const r = parsePostBody({ ...base, brief: "Абзац.", briefEn: "Paragraph.", priority: 2 }, "create");
    expect("data" in r && r.data).toMatchObject({ brief: "Абзац.", briefEn: "Paragraph.", priority: 2 });
  });

  it("rejects a long paragraph and a priority outside 1–5", () => {
    expect(parsePostBody({ ...base, brief: "a".repeat(301) }, "create")).toEqual({ error: expect.stringContaining("brief must be at most 300") });
    expect(parsePostBody({ ...base, priority: 0 }, "create")).toEqual({ error: expect.stringContaining("priority") });
    expect(parsePostBody({ ...base, priority: 6 }, "create")).toEqual({ error: expect.stringContaining("priority") });
  });

  it("lets an edit change or clear the paragraph, with the same limit", () => {
    expect(parsePostEdit({ brief: "Новый.", briefEn: null })).toMatchObject({ data: { brief: "Новый.", briefEn: null } });
    expect(parsePostEdit({ briefEn: "a".repeat(301) })).toEqual({ error: expect.stringContaining("briefEn must be at most 300") });
  });
});
