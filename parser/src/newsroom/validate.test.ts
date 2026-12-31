import { describe, it, expect } from "vitest";
import { validateCreate, validateUpdate } from "./validate";

describe("validateCreate", () => {
  it("accepts a minimal card and a full one", () => {
    expect(validateCreate({ title: "T", flow: "web", status: "found" })).toEqual({ title: "T", flow: "web", status: "found" });
    expect(() => validateCreate({ title: "T", flow: "tg", status: "draft", category: "LIFE", priority: 3, ru: "x", sources: ["https://a.com"], media: [{ url: "https://a.com/i.jpg", credit: "c" }] })).not.toThrow();
  });
  it.each([
    [{ flow: "web", status: "found" }, "title"],
    [{ title: "  ", flow: "web", status: "found" }, "title"],
    [{ title: "T", flow: "radio", status: "found" }, "flow"],
    [{ title: "T", flow: "web", status: "published" }, "draft, found"],
    [{ title: "T", flow: "web", status: "found", category: "NOPE" }, "category"],
    [{ title: "T", flow: "web", status: "found", attempts: 0 }, "attempts"],
    [null, "object"],
  ])("rejects %j", (input, msg) => {
    expect(() => validateCreate(input)).toThrow(msg);
  });
});

describe("validateUpdate", () => {
  it("accepts allowed keys", () => {
    const p = { title: "T", titleEn: "E", status: "written", category: "LIFE", players: ["a"], festival: "f", priority: 5, source: "https://a.com", image: "https://a.com/i.jpg", reviewReason: "r", ru: "x", en: "y", sources: ["https://a.com"], media: [{ url: "https://a.com/i.jpg" }] };
    expect(validateUpdate(p)).toEqual(p);
  });
  it("rejects status published with an actionable message", () => {
    expect(() => validateUpdate({ status: "published" })).toThrow("cards publish <id>");
  });
  it("rejects unknown keys and lists the allowed ones", () => {
    expect(() => validateUpdate({ titleRu: "x" })).toThrow(/titleRu.*allowed keys: .*titleEn/s);
  });
  it.each(["attempts", "lockedBy", "lockedAt", "postSlug", "flow"])("rejects %s", (k) => {
    expect(() => validateUpdate({ [k]: "x" })).toThrow(k);
  });
  it.each([
    [{ status: "bogus" }, "status"],
    [{ priority: 6 }, "priority"],
    [{ priority: 2.5 }, "priority"],
    [{ sources: ["ftp://x"] }, "sources"],
    [{ sources: "https://x" }, "sources"],
    [{ media: [{ url: "javascript:1" }] }, "media"],
    [{ media: [{ credit: "x" }] }, "media"],
    [{ category: "NOPE" }, "category"],
    [{ players: "a" }, "players"],
  ])("rejects %j", (input, msg) => {
    expect(() => validateUpdate(input)).toThrow(msg);
  });
});

describe("unknownPlayers", () => {
  it("accepts a list of names on create and update ([] clears)", () => {
    expect(validateCreate({ title: "T", flow: "web", status: "found", unknownPlayers: ["Klemens Roiter"] }).unknownPlayers).toEqual(["Klemens Roiter"]);
    expect(validateUpdate({ unknownPlayers: [] }).unknownPlayers).toEqual([]);
  });
  it.each([
    ["not an array", "Ivan"],
    ["an empty name", [""]],
    ["a name with a line break", ["A\nB"]],
    ["an overlong name", ["x".repeat(81)]],
    ["too many names", Array.from({ length: 21 }, (_, i) => `Name ${i}`)],
  ])("rejects %s", (_n, v) => {
    expect(() => validateUpdate({ unknownPlayers: v })).toThrow(/unknownPlayers/);
  });
  it("trims and dedupes names", () => {
    expect(validateUpdate({ unknownPlayers: [" Ivan Petrov ", "Ivan Petrov"] }).unknownPlayers).toEqual(["Ivan Petrov"]);
  });
});

describe("headline (TG cards)", () => {
  it("title: the chosen headline comes in the same update (RU title or, for an EN post, titleEn), at most 70 chars", () => {
    expect(validateUpdate({ headline: "title", title: " Злотников подписал команду по Dota 2 " })).toEqual({ headline: "title", title: "Злотников подписал команду по Dota 2" });
    expect(validateUpdate({ headline: "title", titleEn: "Ivey signs with a new team" })).toEqual({ headline: "title", titleEn: "Ivey signs with a new team" });
    expect(() => validateUpdate({ headline: "title" })).toThrow(/in the same update/);
    expect(() => validateUpdate({ headline: "title", title: "x".repeat(71) })).toThrow(/at most 70/);
    expect(() => validateUpdate({ headline: "title", title: "a\nb" })).toThrow(/one line/);
  });
  it("none: no title passed, any titleEn dropped", () => {
    expect(validateUpdate({ headline: "none", status: "approved" })).toEqual({ headline: "none", status: "approved", titleEn: null });
    expect(() => validateUpdate({ headline: "none", title: "x" })).toThrow(/do not pass "title"/);
    expect(() => validateUpdate({ headline: "none", titleEn: "x" })).toThrow(/no titleEn/);
  });
  it("rejects other values; null resets to undecided", () => {
    expect(() => validateUpdate({ headline: "yes" })).toThrow(/headline must be one of/);
    expect(validateUpdate({ headline: null })).toEqual({ headline: null });
  });
});

describe("mediaHiddenEn / hideEn", () => {
  it("an array of http(s) URLs (deduped) and a boolean", () => {
    expect(validateUpdate({ mediaHiddenEn: ["https://s3/a.jpg", "https://s3/a.jpg"], hideEn: false })).toEqual({ mediaHiddenEn: ["https://s3/a.jpg"], hideEn: false });
    expect(validateUpdate({ mediaHiddenEn: [] })).toEqual({ mediaHiddenEn: [] });
    expect(() => validateUpdate({ mediaHiddenEn: "https://s3/a.jpg" })).toThrow(/mediaHiddenEn/);
    expect(() => validateUpdate({ mediaHiddenEn: ["a.jpg"] })).toThrow(/mediaHiddenEn/);
    expect(() => validateUpdate({ hideEn: "yes" })).toThrow(/hideEn/);
  });
});

describe("brief", () => {
  it("is one paragraph of at most 300 characters", () => {
    expect(validateUpdate({ brief: " Абзац. ", briefEn: null })).toEqual({ brief: "Абзац.", briefEn: null });
    expect(() => validateUpdate({ brief: "a".repeat(301) })).toThrow("brief must be at most 300");
    expect(() => validateUpdate({ briefEn: "a\nb" })).toThrow("briefEn is one paragraph");
    expect(() => validateUpdate({ brief: 1 })).toThrow("brief must be a string or null");
  });
});
