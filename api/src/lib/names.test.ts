import { describe, it, expect } from "vitest";
import { entriesFrom, findName, mergeDecision, normName, parseNameBody } from "./names";

const entries = entriesFrom(
  [
    { slug: "artem-lasovsky", nameEn: "Artem Lasovskii", nameRu: "Артём Ласовский", aliases: ["Ласовский"], hendonmobId: "1" },
    { slug: "nikita-kuznetsov", nameEn: "Nikita Kuznetsov", nameRu: "Никита Кузнецов", aliases: ["Иннер"], hendonmobId: "2" },
    { slug: "ivan-petrov", nameEn: "Ivan Petrov", nameRu: "Иван Петров", aliases: [], hendonmobId: null },
  ],
  [
    { ru: "Илья Трифанов", aliases: ["Трифанова"], en: "Ilya Trifanov", kind: "COMMENTATOR", source: "transliteration", confidence: "TRANSLITERATED", hendonmobId: null, player: null },
    { ru: "Сергей Петров", aliases: [], en: "Sergey Petrov", kind: "PLAYER", source: "https://pokerdb.thehendonmob.com/player.php?n=3", confidence: "VERIFIED", hendonmobId: "3", player: null },
    { ru: "Вусден", aliases: [], en: "Wusden", kind: "PLAYER", source: "https://x.com/a", confidence: "VERIFIED", hendonmobId: null, player: null },
  ],
);

describe("normName", () => {
  it("lowercases, ё→е, folds punctuation and hyphens", () => {
    expect(normName("  «Жан-Пьер»  Ёлкин ")).toBe("жан пьер елкин");
  });
});

describe("findName", () => {
  it("players index by nameRu, ё/е- and case-insensitive", () => {
    expect(findName("артем ласовский", entries)).toMatchObject({ found: true, en: "Artem Lasovskii", from: "players", via: "exact", playerSlug: "artem-lasovsky" });
  });
  it("players index by alias and by nameEn", () => {
    expect(findName("Иннер", entries)).toMatchObject({ found: true, en: "Nikita Kuznetsov" });
    expect(findName("Nikita Kuznetsov", entries)).toMatchObject({ found: true, from: "players" });
  });
  it("dictionary entry, any word order, with its confidence", () => {
    expect(findName("Трифанов Илья", entries)).toMatchObject({ found: true, en: "Ilya Trifanov", from: "names", confidence: "transliterated", kind: "commentator" });
    expect(findName("Трифанова", entries)).toMatchObject({ found: true, en: "Ilya Trifanov", via: "exact" });
  });
  it("surname alone when exactly one person has it", () => {
    expect(findName("Кузнецов", entries)).toMatchObject({ found: true, en: "Nikita Kuznetsov", via: "surname" });
  });
  it("a full name against a surname-only entry", () => {
    expect(findName("Михаил Вусден", entries)).toMatchObject({ found: true, en: "Wusden", via: "surname" });
  });
  it("an ambiguous surname is not resolved", () => {
    const r = findName("Петров", entries);
    expect(r.found).toBe(false);
    expect(r).toMatchObject({ ambiguous: [{ en: "Ivan Petrov" }, { en: "Sergey Petrov" }] });
  });
  it("first name alone never matches by surname rule", () => {
    expect(findName("Никита", entries)).toEqual({ query: "Никита", found: false });
  });
  it("unknown name", () => {
    expect(findName("Серхио Вамос", entries)).toEqual({ query: "Серхио Вамос", found: false });
  });
  it("the same person in the base and the dictionary → the base wins, not ambiguous", () => {
    const both = entriesFrom(
      [{ slug: "a", nameEn: "Artem Lasovskii", nameRu: "Артём Ласовский", aliases: [], hendonmobId: null }],
      [{ ru: "Артем Ласовский", aliases: [], en: "Artem Lasovskii", kind: "PLAYER", source: "https://x.com", confidence: "VERIFIED", hendonmobId: null, player: null }],
    );
    expect(findName("Артём Ласовский", both)).toMatchObject({ found: true, from: "players" });
  });
});

describe("parseNameBody", () => {
  const ok = { ru: "Илья Трифанов", en: "Ilya Trifanov", kind: "commentator", source: "transliteration", confidence: "transliterated" };
  it("accepts lowercase kind/confidence and normalizes", () => {
    expect(parseNameBody({ ...ok, aliases: ["Трифанова", "илья трифанов"] })).toMatchObject({
      ru: "Илья Трифанов", ruKey: "илья трифанов", kind: "COMMENTATOR", confidence: "TRANSLITERATED", aliases: ["Трифанова"], replace: false,
    });
  });
  it.each([
    [{ ...ok, ru: "Ilya" }, "ru must be"],
    [{ ...ok, en: "Илья" }, "en must be"],
    [{ ...ok, kind: "judge" }, "kind must be"],
    [{ ...ok, confidence: "maybe" }, "confidence must be"],
    [{ ...ok, source: "https://x.com" }, "transliterated name has source"],
    [{ ...ok, confidence: "verified" }, "verified name needs source"],
    [{ ...ok, hendonmobId: 123 }, "hendonmobId"],
    [{ ...ok, aliases: ["Trifanov"] }, "aliases"],
    [{ ...ok, extra: 1 }, "unknown key"],
  ])("rejects %j", (body, msg) => {
    const r = parseNameBody(body as Record<string, unknown>);
    expect("error" in r && r.error).toContain(msg);
  });
});

describe("mergeDecision", () => {
  it("never downgrades verified", () => {
    expect(mergeDecision({ en: "A", confidence: "VERIFIED" }, { en: "B", confidence: "TRANSLITERATED", replace: false })).toBe("keep");
  });
  it("upgrades transliterated", () => {
    expect(mergeDecision({ en: "A", confidence: "TRANSLITERATED" }, { en: "B", confidence: "VERIFIED", replace: false })).toBe("update");
  });
  it("a different verified spelling needs replace", () => {
    expect(mergeDecision({ en: "A", confidence: "VERIFIED" }, { en: "B", confidence: "VERIFIED", replace: false })).toBe("conflict");
    expect(mergeDecision({ en: "A", confidence: "VERIFIED" }, { en: "B", confidence: "VERIFIED", replace: true })).toBe("update");
    expect(mergeDecision({ en: "A", confidence: "VERIFIED" }, { en: "a", confidence: "VERIFIED", replace: false })).toBe("update");
  });
});
