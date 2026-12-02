import type { DateTimeFormatOptions, NumberFormatOptions, createFormatter } from "next-intl";

/**
 * Display formatting. Date/number helpers take a next-intl formatter (`useFormatter()` in components,
 * `await getFormatter()` in async server code), so locale and the configured TIME_ZONE come from one place
 * and the server and the browser print the same string. Pass `timeZone: "UTC"` for values stored as
 * wall-clock time tagged UTC (festival and result dates, story day keys).
 *
 * `formatMoney` / `formatDateRange` take a locale string instead: they need a fixed shape in every locale
 * (the design's leading currency sign, "4–14 дек" ranges) and also run in metadata code.
 */
export type Formatter = ReturnType<typeof createFormatter>;
type DateInput = string | number | Date;

const MINUTE = 60_000;

const toDate = (v: DateInput) => (v instanceof Date ? v : new Date(v));

/** BCP 47 tag for the app locale, for the few places that call Intl directly. */
export const intlLocale = (locale: string) => (locale === "ru" ? "ru-RU" : "en-US");

/** A date, by default "1 декабря 2026 г." / "December 1, 2026", in the configured time zone. */
export function formatDate(
  f: Formatter,
  value: DateInput,
  options: DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  return f.dateTime(toDate(value), options);
}

/** Calendar badge month: "ДЕК" / "DEC" of a wall-clock (UTC) date. */
export function formatMonthShort(f: Formatter, value: DateInput): string {
  return f.dateTime(toDate(value), { month: "short", timeZone: "UTC" }).replace(".", "").toUpperCase();
}

/**
 * A "YYYY-MM" month's name: "ноябрь" / "November", or with `genitive` "ноября" / "November" (ICU only prints the
 * Russian genitive next to a day, so it formats "1 ноября" and drops the day).
 */
export function formatMonthName(f: Formatter, month: string, genitive = false): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  if (!genitive) return f.dateTime(date, { month: "long", timeZone: "UTC" });
  return f.dateTime(date, { day: "numeric", month: "long", timeZone: "UTC" }).replace(/\d+/g, "").trim();
}

/** Locale number; compact never pads a ".0" (Node's ICU does, browsers don't — a hydration mismatch). */
export function formatNumber(f: Formatter, n: number, options: NumberFormatOptions = {}): string {
  return f.number(n, options.notation === "compact" ? { minimumFractionDigits: 0, maximumFractionDigits: 1, ...options } : options);
}

/**
 * Compact age of a timestamp: "15 мин", "3 ч", "2 д" / "15m", "3h", "2d"; under a minute (or a clock slightly
 * behind) → `justNow` ("только что" / "just now" from the messages) instead of "0 мин".
 */
export function formatRelative(f: Formatter, value: DateInput, now: number, justNow?: string): string {
  const m = Math.max(0, Math.floor((now - toDate(value).getTime()) / MINUTE));
  if (m === 0 && justNow) return justNow;
  const [n, unit] = m < 60 ? [m, "minute"] : m < 24 * 60 ? [Math.floor(m / 60), "hour"] : [Math.floor(m / (24 * 60)), "day"];
  // ICU's narrow "д." keeps a dot that "мин"/"ч" don't have.
  return f.number(n, { style: "unit", unit, unitDisplay: "narrow" }).replace(/\.$/, "");
}

export function formatMoney(amount: number, currency = "USD", locale = "ru", compact = false): string {
  const opts: Intl.NumberFormatOptions = {
    notation: compact ? "compact" : "standard",
    // Explicit minimum: Node's ICU otherwise pads compact to "$640.0K" while browsers print "$640K",
    // which breaks hydration of server-rendered pages.
    minimumFractionDigits: 0,
    maximumFractionDigits: compact ? 1 : 0,
  };
  let formatted: string;
  try {
    // Design keeps the currency sign in front in every locale: "$3.2M", "$1 342 000" (ru) / "$1,342,000" (en).
    formatted = new Intl.NumberFormat("en-US", { ...opts, style: "currency", currency }).format(amount);
  } catch {
    // Not a well-formed ISO code (scraped data): plain number + the code, never a crashed page.
    formatted = [new Intl.NumberFormat("en-US", opts).format(amount), currency].filter(Boolean).join(" ");
  }
  return locale === "ru" && !compact ? formatted.replace(/,/g, " ") : formatted;
}

/** Festival dates (wall-clock, UTC): "4–14 дек" / "Dec 4–14", "25 нояб – 5 дек" across months. */
export function formatDateRange(start: string | null, end: string | null, locale: string): string {
  if (!start) return "";
  const s = new Date(start);
  const dayMonth = (d: Date) =>
    new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(d).replace(".", "");
  if (!end) return dayMonth(s);
  const e = new Date(end);
  if (s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear()) {
    const month = new Intl.DateTimeFormat(intlLocale(locale), { month: "short", timeZone: "UTC" }).format(s).replace(".", "");
    return locale === "ru"
      ? `${s.getUTCDate()}–${e.getUTCDate()} ${month}`
      : `${month} ${s.getUTCDate()}–${e.getUTCDate()}`;
  }
  return `${dayMonth(s)} – ${dayMonth(e)}`;
}
