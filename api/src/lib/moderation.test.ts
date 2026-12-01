import { describe, it, expect } from "vitest";
import { validateComment, COMMENT_MAX_LENGTH, COMMENT_ERROR_MESSAGES } from "./moderation";

describe("validateComment", () => {
  it("trims and collapses blank lines", () => {
    expect(validateComment("  Отличный разбор!\n\n\n\nСпасибо  ")).toEqual({ ok: true, text: "Отличный разбор!\n\nСпасибо" });
  });
  it("rejects empty text", () => {
    expect(validateComment("   \n ")).toEqual({ ok: false, error: "empty" });
    expect(validateComment(undefined)).toEqual({ ok: false, error: "empty" });
  });
  it("rejects text over the limit", () => {
    expect(validateComment("a".repeat(COMMENT_MAX_LENGTH + 1))).toEqual({ ok: false, error: "too_long" });
    expect(validateComment("a".repeat(COMMENT_MAX_LENGTH)).ok).toBe(true);
  });
  it("rejects links and Telegram handles to channels", () => {
    for (const t of ["заходи https://spam.io", "www.bet.com", "пиши t.me/promo", "best-bonus.bet топ"]) {
      expect(validateComment(t)).toEqual({ ok: false, error: "links" });
    }
  });
  it("keeps poker talk with dots and casino names", () => {
    expect(validateComment("Casino Barcelona, стек 2.4M, A.K. на баттоне").ok).toBe(true);
  });
  it("rejects spam phrases regardless of case", () => {
    expect(validateComment("Лучший ПРОМОКОД на бонус")).toEqual({ ok: false, error: "blocked" });
    expect(validateComment("заработок без вложений, пиши в лс")).toEqual({ ok: false, error: "blocked" });
  });
});

describe("COMMENT_ERROR_MESSAGES", () => {
  it("has human text for every validation code", () => {
    for (const code of ["empty", "too_long", "links", "blocked"] as const) expect(COMMENT_ERROR_MESSAGES[code]).toMatch(/\w/);
  });
});
