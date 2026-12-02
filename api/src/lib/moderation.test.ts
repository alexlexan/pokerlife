import { describe, it, expect } from "vitest";
import {
  validateComment, COMMENT_MAX_LENGTH, COMMENT_ERROR_MESSAGES, telegramHandles, isKnownMention, publicName,
} from "./moderation";

describe("validateComment", () => {
  it("trims and collapses blank lines", () => {
    expect(validateComment("  Отличный разбор!\n\n\n\nСпасибо  ")).toEqual({ ok: true, text: "Отличный разбор!\n\nСпасибо", handles: [] });
  });
  it("rejects empty text", () => {
    expect(validateComment("   \n ")).toEqual({ ok: false, error: "empty" });
    expect(validateComment(undefined)).toEqual({ ok: false, error: "empty" });
    expect(validateComment("​⁠")).toEqual({ ok: false, error: "empty" });
  });
  it("rejects text over the limit", () => {
    expect(validateComment("a".repeat(COMMENT_MAX_LENGTH + 1))).toEqual({ ok: false, error: "too_long" });
    expect(validateComment("a".repeat(COMMENT_MAX_LENGTH)).ok).toBe(true);
  });
  it("rejects links and Telegram links", () => {
    for (const t of ["заходи https://spam.io", "www.bet.com", "пиши t.me/promo", "best-bonus.bet топ"]) {
      expect(validateComment(t)).toEqual({ ok: false, error: "links" });
    }
  });
  it("rejects disguised links", () => {
    for (const t of [
      "t . me/scam", "t․me/scam", "ｔ．ｍｅ/scam", "t.mе/scam" /* Cyrillic е */, "pokerok .com", "pokerok . com",
      "заходи на pokerdom точка ком", "pokerdom dot com", "pokerdom.casino", "joycasino.games", "рокеrок.соm" /* mixed */,
      "pokerdom.рф", "tg://resolve?domain=x", "telegram.me/x",
    ]) {
      expect(validateComment(t), t).toEqual({ ok: false, error: "links" });
    }
  });
  it("keeps poker talk with dots, abbreviations and casino names", () => {
    for (const t of [
      "Casino Barcelona, стек 2.4M, A.K. на баттоне", "т.к. он сыграл, и т.д.", "т.е. фолд", "в 3.5 раза больше",
      "Хорошо сыграл. Me too", "Сыграл в казино. Net result +2k", "точка зрения у него странная", "Pokerdom и GG хорошие румы",
    ]) {
      expect(validateComment(t).ok, t).toBe(true);
    }
  });
  it("rejects spam phrases regardless of case, spacing and look-alikes", () => {
    for (const t of [
      "Лучший ПРОМОКОД на бонус", "заработок без вложений, пиши в лс", "пр0мокод", "п р о м о к о д", "промо код",
      "прoмокод" /* Latin o */, "пиши в​лс", "фриспины тут", "реферальная ссылка", "Use my PROMO CODE", "free spins!",
    ]) {
      expect(validateComment(t), t).toEqual({ ok: false, error: "blocked" });
    }
  });
  it("masks swear words instead of rejecting", () => {
    expect(validateComment("ну это хуйня полная")).toEqual({ ok: true, text: "ну это х**** полная", handles: [] });
    expect(validateComment("holy shit")).toEqual({ ok: true, text: "holy s***", handles: [] });
  });
  it("strips invisible characters but keeps emoji", () => {
    const r = validateComment("кра​сиво 👨‍👩‍👧 ❤️");
    expect(r).toEqual({ ok: true, text: "красиво 👨‍👩‍👧 ❤️", handles: [] });
  });
  it("returns Telegram-like handles for the route to check", () => {
    expect(validateComment("пиши @pokerbonus_bot")).toEqual({ ok: true, text: "пиши @pokerbonus_bot", handles: ["pokerbonus_bot"] });
  });
});

describe("telegramHandles", () => {
  it("finds Latin handles, folding Cyrillic look-alikes", () => {
    expect(telegramHandles("@Pokerbonus и @рokerbot" /* Cyrillic р */)).toEqual(["pokerbonus", "pokerbot"]);
  });
  it("ignores Cyrillic names, short words and e-mail-like text", () => {
    expect(telegramHandles("@Иван, согласен. @Акос тоже")).toEqual([]);
    expect(telegramHandles("@abc")).toEqual([]);
    expect(telegramHandles("mail@example")).toEqual([]);
  });
});

describe("isKnownMention", () => {
  const names = ["John Smith", "Алексей Петров", "Inner", "Kuznetsov"];
  it("accepts a whole name, its first word and nicknames", () => {
    expect(isKnownMention("john", names)).toBe(true);
    expect(isKnownMention("johnsmith", names)).toBe(true);
    expect(isKnownMention("john_smith", names)).toBe(true);
    expect(isKnownMention("kuznetsov", names)).toBe(true);
  });
  it("rejects unknown handles", () => {
    expect(isKnownMention("pokerbonus_bot", names)).toBe(false);
  });
});

describe("publicName", () => {
  it("passes normal names", () => {
    expect(publicName("Иван Петров")).toBe("Иван Петров");
    expect(publicName(null)).toBe(null);
  });
  it("hides names that advertise", () => {
    expect(publicName("Промокод t.me/bonus")).toBe(null);
    expect(publicName("pokerdom.casino")).toBe(null);
    expect(publicName("Пиши @bonus_bot")).toBe(null);
    expect(publicName("ПРОМО КОД 777")).toBe(null);
  });
  it("masks swear words in names", () => {
    expect(publicName("Сука Злая")).toBe("С*** Злая");
  });
});

describe("COMMENT_ERROR_MESSAGES", () => {
  it("has human text for every validation code", () => {
    for (const code of ["empty", "too_long", "links", "blocked", "mention", "daily_limit", "duplicate"] as const) {
      expect(COMMENT_ERROR_MESSAGES[code]).toMatch(/\w/);
    }
  });
});
