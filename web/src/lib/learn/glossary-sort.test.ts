import { describe, it, expect } from "vitest";
import { sortKey, matches } from "./glossary-sort";

describe("sortKey", () => {
  it("ignores spaces, hyphens, slashes and case", () => {
    expect(["Omaha / PLO", "Omaha Hi-Lo", "Off-suit"].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))).toEqual(["Off-suit", "Omaha Hi-Lo", "Omaha / PLO"]);
  });
  it("digits first", () => expect(sortKey("2-7 Triple Draw") < sortKey("Ace")).toBe(true));
});
describe("matches", () => {
  const t = { en: "Gutshot", ru: "Гатшот", also: ["Belly buster", "Inside straight draw"] };
  it.each(["gut", "ГАТ", "inside", "belly"])("%s", (q) => expect(matches(t, q)).toBe(true));
  it("ignores ё, spaces and hyphens", () => {
    expect(matches({ en: "Turn", ru: "Тёрн" }, "терн")).toBe(true);
    expect(matches({ en: "All-in", ru: "Олл-ин" }, "олл ин")).toBe(true);
    expect(matches({ en: "All-in", ru: "Олл-ин" }, "all in")).toBe(true);
    expect(matches({ en: "3-bet", ru: "3-бет" }, "3бет")).toBe(true);
    expect(matches({ en: "3-bet", ru: "3-бет" }, "3-бет")).toBe(true);
  });
  it("misses", () => expect(matches(t, "flush")).toBe(false));
});
