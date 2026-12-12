// api/src/lib/notify/texts.ts — notification texts (RU/EN by User.locale) and site links. Pure.

export type Locale = "ru" | "en";
export type NotificationText = { title: string; body: string | null };

export const normLocale = (s: string | null | undefined): Locale => (s === "en" ? "en" : "ru");

/** The site's base URL: the first FRONTEND_URL value (it may be a comma-separated list), without a trailing slash. */
export function frontendBase(): string {
  const first = (process.env.FRONTEND_URL ?? "").split(",")[0]?.trim().replace(/\/+$/, "");
  return first || "http://localhost:3000";
}

/** Absolute link to a site path (`/posts/x`); English pages live under /en (next-intl, localePrefix as-needed). */
export const absoluteUrl = (path: string, locale: Locale): string => `${frontendBase()}${locale === "en" ? "/en" : ""}${path}`;

/** For Telegram's parse_mode HTML. */
export const escapeHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const formatUsd = (usd: number, locale: Locale): string =>
  "$" + new Intl.NumberFormat(locale === "en" ? "en-US" : "ru-RU", { maximumFractionDigits: 0 }).format(Math.round(usd));

const ordinal = (n: number) => {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${tail}`;
};

const TITLE_MAX = 120;
const firstLine = (text: string | null | undefined): string | null => {
  const line = text?.split("\n").map((l) => l.trim()).find(Boolean);
  if (!line) return null;
  return line.length > TITLE_MAX ? line.slice(0, TITLE_MAX - 1) + "…" : line;
};

export function streamLiveText(locale: Locale, s: { name: string; title: string | null }): NotificationText {
  return { title: locale === "en" ? `🔴 ${s.name} is live` : `🔴 ${s.name} в эфире`, body: s.title || null };
}

export function newPostText(
  locale: Locale,
  p: { title: string | null; titleEn: string | null; text: string | null; textEn: string | null; author: string | null },
): NotificationText {
  const title = locale === "en"
    ? p.titleEn || p.title || firstLine(p.textEn) || firstLine(p.text)
    : p.title || p.titleEn || firstLine(p.text) || firstLine(p.textEn);
  return { title: title || (locale === "en" ? "New post" : "Новый пост"), body: p.author };
}

export function bigResultText(
  locale: Locale,
  r: { player: string; place: number | null; event: string | null; prizeUsd: number | null },
): NotificationText {
  const en = locale === "en";
  const parts: string[] = [];
  if (r.place != null) parts.push(en ? `${ordinal(r.place)} place` : `${r.place} место`);
  if (r.event) parts.push(r.place != null ? (en ? `in ${r.event}` : `в ${r.event}`) : r.event);
  let line = parts.join(" ");
  if (r.prizeUsd != null) line = line ? `${line} — ${formatUsd(r.prizeUsd, locale)}` : formatUsd(r.prizeUsd, locale);
  return { title: line ? `🏆 ${r.player}: ${line}` : `🏆 ${r.player}`, body: null };
}

export function testText(locale: Locale): NotificationText {
  return locale === "en"
    ? { title: "PokerLife test notification", body: "Notifications work on this channel" }
    : { title: "Тестовое уведомление PokerLife", body: "Уведомления в этом канале работают" };
}
