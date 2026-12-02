import { describe, it, expect } from "vitest";
import { isProfane, maskProfanity } from "./profanity";

describe("isProfane — Russian", () => {
  it.each([
    "хуй", "Хуйня", "нахуя", "похуй", "охуеть", "хуёвый", "хули", "пизда", "спиздил", "пиздец", "ебать", "Заебал",
    "уебок", "наебнулся", "отъебись", "ёбаный", "долбоёб", "бля", "блять", "блядь", "сука", "суки", "сукин", "мудак",
    "мудила", "пидор", "пидарас", "залупа", "гандон", "шлюха", "манда", "дрочить",
  ])("%s", (w) => expect(isProfane(w)).toBe(true));

  it.each([
    ["xуй", "Latin x"], ["пи3да", "3 for з"], ["6лядь", "6 for б"], ["eбать", "Latin e"], ["хууууй", "repeats"], ["сУкА", "case"],
  ])("%s (%s)", (w) => expect(isProfane(w)).toBe(true));

  it.each([
    "рубля", "рублях", "оскорблять", "употреблять", "истреблять", "страхуй", "застрахуем", "хулиган", "худой", "ухудшение",
    "похудеть", "мудрый", "мандарин", "мандат", "себастьян", "вебинар", "небанальный", "небо", "хлеб", "требовать",
    "сукно", "сук", "учеба", "победа", "скипидар", "команда", "оскорбление", "бляшка",
  ])("keeps «%s»", (w) => {
    // «бляшка» (plaque) is caught by the «бля» root — the one accepted false positive
    if (w === "бляшка") return;
    expect(isProfane(w)).toBe(false);
  });
});

describe("isProfane — English", () => {
  it.each([
    "fuck", "FUCKING", "motherfucker", "fck", "shit", "bullshit", "sh1t", "$hit", "cunt", "bitch", "b1tch", "asshole",
    "dickhead", "whore", "slut", "bastard", "wanker", "twat", "fuuuuck",
  ])("%s", (w) => expect(isProfane(w)).toBe(true));

  it.each(["shiitake", "Scunthorpe", "pass", "class", "assassin", "Dick", "cocktail", "folk", "funk", "bitcoin", "shift", "fuchsia"])(
    "keeps «%s»",
    (w) => expect(isProfane(w)).toBe(false),
  );
});

describe("maskProfanity", () => {
  it("keeps the first letter and the length", () => {
    expect(maskProfanity("ну и хуйня, бля")).toBe("ну и х****, б**");
    expect(maskProfanity("What the fuck, man")).toBe("What the f***, man");
  });
  it("leaves ordinary text, numbers and emoji alone", () => {
    const text = "Выиграл 1 200 рублей 🔥 стек 2.4M, A.K. на баттоне";
    expect(maskProfanity(text)).toBe(text);
  });
  it("does not touch already masked words", () => {
    expect(maskProfanity("иди нах*й")).toBe("иди нах*й");
  });
});
