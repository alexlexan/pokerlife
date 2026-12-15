import { describe, it, expect, afterEach, vi } from "vitest";
import { absoluteUrl, bigResultText, escapeHtml, formatUsd, frontendBase, newPostText, normLocale, streamLiveText, testText } from "./texts";

afterEach(() => vi.unstubAllEnvs());

describe("frontendBase / absoluteUrl", () => {
  it("first FRONTEND_URL value, no trailing slash; /en prefix for en", () => {
    vi.stubEnv("FRONTEND_URL", "https://poker-loop.com/, https://www.poker-loop.com");
    expect(frontendBase()).toBe("https://poker-loop.com");
    expect(absoluteUrl("/posts/a", "ru")).toBe("https://poker-loop.com/ru/posts/a");
    expect(absoluteUrl("/posts/a", "en")).toBe("https://poker-loop.com/en/posts/a");
  });
  it("defaults to localhost:3000", () => {
    vi.stubEnv("FRONTEND_URL", "");
    expect(frontendBase()).toBe("http://localhost:3000");
  });
});

describe("normLocale / escapeHtml / formatUsd", () => {
  it("en stays en, anything else is ru", () => {
    expect(normLocale("en")).toBe("en");
    expect(normLocale("de")).toBe("ru");
    expect(normLocale(null)).toBe("ru");
  });
  it("escapes &, <, >, quotes", () => {
    expect(escapeHtml(`<b>"A&B"</b>`)).toBe("&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;");
  });
  it("whole dollars with grouping", () => {
    expect(formatUsd(123456.7, "en")).toBe("$123,457");
    expect(formatUsd(123456, "ru").replace(/\s/g, " ")).toBe("$123 456");
  });
});

describe("texts", () => {
  it("stream live", () => {
    expect(streamLiveText("ru", { name: "Lex", title: "Turbo" })).toEqual({ title: "🔴 Lex в эфире", body: "Turbo" });
    expect(streamLiveText("en", { name: "Lex", title: null })).toEqual({ title: "🔴 Lex is live", body: null });
  });
  it("new post: the title in the locale, else the other language, else the text's first line", () => {
    const p = { title: "Заголовок", titleEn: "Headline", text: "Текст", textEn: null, author: "Lex" };
    expect(newPostText("ru", p)).toEqual({ title: "Заголовок", body: "Lex" });
    expect(newPostText("en", p)).toEqual({ title: "Headline", body: "Lex" });
    expect(newPostText("en", { ...p, titleEn: null })).toEqual({ title: "Заголовок", body: "Lex" });
    const long = "x".repeat(200);
    expect(newPostText("ru", { ...p, title: null, titleEn: null, text: `${long}\nmore` }).title).toBe("x".repeat(119) + "…");
    expect(newPostText("ru", { ...p, title: null, titleEn: null, text: null, author: null })).toEqual({ title: "Новый пост", body: null });
  });
  it("big result: place and prize", () => {
    expect(bigResultText("ru", { player: "Lex", place: 1, event: "Main Event", prizeUsd: 150000 }).title.replace(/\s/g, " "))
      .toBe("🏆 Lex: 1 место в Main Event — $150 000");
    expect(bigResultText("en", { player: "Lex", place: 2, event: "Main Event", prizeUsd: null }).title).toBe("🏆 Lex: 2nd place in Main Event");
    expect(bigResultText("en", { player: "Lex", place: null, event: null, prizeUsd: 250000 }).title).toBe("🏆 Lex: $250,000");
    expect(bigResultText("en", { player: "Lex", place: 3, event: null, prizeUsd: null }).title).toBe("🏆 Lex: 3rd place");
  });
  it("test", () => {
    expect(testText("ru").title).toBe("Тестовое уведомление PokerLoop");
    expect(testText("en").title).toBe("PokerLoop test notification");
  });
});
