import { describe, it, expect } from "vitest";
import { createFormatter } from "next-intl";
import { TIME_ZONE } from "@/i18n/routing";
import {
  formatDate, formatDateRange, formatMoney, formatMonthName, formatMonthShort, formatNumber, formatRelative, intlLocale,
} from "./format";

const ru = createFormatter({ locale: "ru", timeZone: TIME_ZONE });
const en = createFormatter({ locale: "en", timeZone: TIME_ZONE });

describe("intlLocale", () => {
  it("maps the app locale to a BCP 47 tag", () => {
    expect(intlLocale("ru")).toBe("ru-RU");
    expect(intlLocale("en")).toBe("en-US");
  });
});

describe("formatDate", () => {
  // 21:30 UTC on Nov 30 is already Dec 1 in Moscow: the configured zone decides the day.
  const late = "2026-11-30T21:30:00Z";
  it("defaults to a long date in the configured time zone", () => {
    expect(formatDate(en, late)).toBe("December 1, 2026");
    expect(formatDate(ru, late)).toBe("1 декабря 2026 г.");
  });
  it("takes Intl options (UTC for wall-clock dates)", () =>
    expect(formatDate(en, late, { day: "numeric", month: "long", timeZone: "UTC" })).toBe("November 30"));
  it("accepts Date and epoch ms", () => {
    expect(formatDate(en, new Date(late), { day: "numeric", month: "short" })).toBe("Dec 1");
    expect(formatDate(en, Date.parse(late), { day: "numeric", month: "short" })).toBe("Dec 1");
  });
});

describe("formatMonthShort", () => {
  it("upper-case short month without the abbreviation dot, UTC day", () => {
    expect(formatMonthShort(ru, "2026-12-01T00:00:00Z")).toBe("ДЕК");
    expect(formatMonthShort(en, "2026-11-30T23:00:00Z")).toBe("NOV");
  });
});

describe("formatNumber", () => {
  it("groups by locale", () => {
    expect(formatNumber(en, 2418)).toBe("2,418");
    expect(formatNumber(ru, 2418)).toBe("2 418");
  });
  it("compact without a padded .0 (same on server and browser)", () => {
    expect(formatNumber(en, 12000, { notation: "compact" })).toBe("12K");
    expect(formatNumber(en, 1250, { notation: "compact" })).toBe("1.3K");
    expect(formatNumber(ru, 1250, { notation: "compact" })).toBe("1,3 тыс.");
  });
});

describe("formatRelative", () => {
  const now = Date.parse("2026-11-30T12:00:00Z");
  it("ru", () => {
    expect(formatRelative(ru, "2026-11-30T11:45:00Z", now)).toBe("15 мин");
    expect(formatRelative(ru, "2026-11-30T09:00:00Z", now)).toBe("3 ч");
    expect(formatRelative(ru, "2026-11-28T12:00:00Z", now)).toBe("2 д");
  });
  it("en", () => {
    expect(formatRelative(en, "2026-11-30T09:00:00Z", now)).toBe("3h");
    expect(formatRelative(en, "2026-11-30T11:59:00Z", now)).toBe("1m");
  });
  it("under a minute: the «just now» label, not «0 мин»", () => {
    expect(formatRelative(en, "2026-11-30T11:59:30Z", now, "just now")).toBe("just now");
    expect(formatRelative(ru, "2026-11-30T11:59:30Z", now, "только что")).toBe("только что");
    expect(formatRelative(en, "2026-11-30T11:59:00Z", now, "just now")).toBe("1m");
  });
  it("never negative for a clock slightly behind", () =>
    expect(formatRelative(en, "2026-11-30T12:01:00Z", now, "just now")).toBe("just now"));
});

describe("formatMoney", () => {
  it("compact", () => expect(formatMoney(3214800, "USD", "en", true)).toBe("$3.2M"));
  it("compact drops a trailing .0 (same output on server and browser)", () =>
    expect(formatMoney(640000, "USD", "ru", true)).toBe("$640K"));
  it("compact ignores ru locale to match the design", () => expect(formatMoney(3214800, "USD", "ru", true)).toBe("$3.2M"));
  it("full ru uses thin spaces and a leading sign", () => expect(formatMoney(1342000, "USD", "ru")).toBe("$1 342 000"));
  it("full", () => expect(formatMoney(1342000, "USD", "en")).toBe("$1,342,000"));
  it("a malformed currency code never throws: number + code", () => {
    expect(formatMoney(1342000, "USDT", "en")).toBe("1,342,000 USDT");
    expect(formatMoney(1342000, "USDT", "ru")).toBe("1 342 000 USDT");
    expect(formatMoney(3214800, "GTD$", "en", true)).toBe("3.2M GTD$");
    expect(formatMoney(500, "", "en")).toBe("500");
  });
});

describe("formatDateRange", () => {
  it("same month en", () => expect(formatDateRange("2026-12-04", "2026-12-14", "en")).toBe("Dec 4–14"));
  it("same month ru", () => expect(formatDateRange("2026-12-04", "2026-12-14", "ru")).toBe("4–14 дек"));
  it("across months", () => expect(formatDateRange("2026-11-25", "2026-12-05", "en")).toBe("Nov 25 – Dec 5"));
  it("start only", () => expect(formatDateRange("2026-12-04", null, "ru")).toBe("4 дек"));
  it("nothing without a start", () => expect(formatDateRange(null, "2026-12-04", "ru")).toBe(""));
});

describe("formatMonthName", () => {
  it("names a YYYY-MM month, nominative by default", () => {
    expect(formatMonthName(ru, "2026-11")).toBe("ноябрь");
    expect(formatMonthName(en, "2026-11")).toBe("November");
  });
  it("genitive drops the day ICU needs for it", () => {
    expect(formatMonthName(ru, "2026-11", true)).toBe("ноября");
    expect(formatMonthName(ru, "2027-03", true)).toBe("марта");
    expect(formatMonthName(en, "2026-11", true)).toBe("November");
  });
});
