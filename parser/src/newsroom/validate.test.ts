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
