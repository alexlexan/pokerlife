import { describe, it, expect } from "vitest";
import { ApiError } from "@/lib/api";
import { describeBrowser, errorKey, formatStat, screenshotProblem, shortPageUrl, telegramContact } from "./feedback";

describe("formatStat", () => {
  it("exact below 100, then rounded down with a plus", () => {
    expect(formatStat(0, "ru")).toBe("0");
    expect(formatStat(55, "ru")).toBe("55");
    expect(formatStat(99, "en")).toBe("99");
    expect(formatStat(127, "ru")).toBe("120+");
    expect(formatStat(1234, "ru")).toBe("1 200+");
    expect(formatStat(1234, "en")).toBe("1,200+");
  });
});

describe("describeBrowser", () => {
  it.each([
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36", "Chrome 142 · macOS"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "Safari 18 · iOS"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36 Edg/141.0", "Edge 141 · Windows"],
    ["Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 YaBrowser/25.2 Mobile Safari/537.36", "Yandex 25 · Android"],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", "Firefox 133 · Linux"],
    ["curl/8", "Unknown browser"],
  ])("%s → %s", (ua, out) => expect(describeBrowser(ua)).toBe(out));
});

describe("screenshotProblem", () => {
  it("PNG/JPEG/WebP up to 5 MB", () => {
    expect(screenshotProblem({ type: "image/png", size: 1000 })).toBeNull();
    expect(screenshotProblem({ type: "image/webp", size: 5 * 1024 * 1024 })).toBeNull();
    expect(screenshotProblem({ type: "image/gif", size: 10 })).toBe("type");
    expect(screenshotProblem({ type: "image/jpeg", size: 5 * 1024 * 1024 + 1 })).toBe("size");
  });
});

describe("telegramContact", () => {
  it("accepts @name, name and t.me links", () => {
    expect(telegramContact("@pokerlife_partners")).toEqual({ label: "@pokerlife_partners", href: "https://t.me/pokerlife_partners" });
    expect(telegramContact("https://t.me/pl_ads")).toEqual({ label: "@pl_ads", href: "https://t.me/pl_ads" });
    expect(telegramContact("")).toBeNull();
    expect(telegramContact(undefined)).toBeNull();
    expect(telegramContact("not a handle!")).toBeNull();
  });
});

describe("shortPageUrl", () => {
  it("host + path", () => {
    expect(shortPageUrl("https://poker-loop.com/ru/players/x?tab=1#a")).toBe("poker-loop.com/ru/players/x");
    expect(shortPageUrl("https://poker-loop.com/")).toBe("poker-loop.com");
  });
});

describe("errorKey", () => {
  it("maps API errors to messages", () => {
    expect(errorKey(new ApiError(429, "rate_limited"))).toBe("rateLimited");
    expect(errorKey(new ApiError(415, "unsupported_type"))).toBe("screenshotType");
    expect(errorKey(new ApiError(413, "too_large"))).toBe("screenshotSize");
    expect(errorKey(new ApiError(503, "uploads_disabled"))).toBe("screenshotUnavailable");
    expect(errorKey(new ApiError(400, "contact_required"))).toBe("contactRequired");
    expect(errorKey(new Error("x"))).toBe("generic");
  });
});
