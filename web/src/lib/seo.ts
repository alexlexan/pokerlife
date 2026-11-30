import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

export type Locale = (typeof routing.locales)[number];

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://pokerlife.ru").replace(/\/$/, "");
export const SITE_NAME = "PokerLife";

export const OG_LOCALE: Record<Locale, string> = { ru: "ru_RU", en: "en_US" };

/** Path as the router serves it: "/players" → "/players" (ru) or "/en/players". */
export function localePath(path: string, locale: Locale): string {
  const clean = path === "/" ? "" : path;
  return locale === routing.defaultLocale ? clean || "/" : `/${locale}${clean}`;
}

export function absoluteUrl(path: string, locale: Locale): string {
  return `${SITE_URL}${localePath(path, locale)}`;
}

/**
 * canonical + hreflang for a page that exists in `available` locales.
 * A locale outside `available` (e.g. /en for an untranslated post) points its canonical at the default one.
 */
export function alternates(
  path: string,
  locale: Locale,
  available: readonly Locale[] = routing.locales,
): Metadata["alternates"] {
  const own = available.includes(locale) ? locale : routing.defaultLocale;
  const languages: Record<string, string> = {};
  if (available.length > 1) {
    for (const l of available) languages[l] = absoluteUrl(path, l);
    languages["x-default"] = absoluteUrl(path, available.includes(routing.defaultLocale) ? routing.defaultLocale : available[0]);
  }
  return { canonical: absoluteUrl(path, own), ...(available.length > 1 ? { languages } : {}) };
}

/** Plain text for meta descriptions: no markdown, single spaces, cut on a word. */
export function metaDescription(text: string | null | undefined, max = 160): string {
  const plain = (text ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_#>`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).trim()}…`;
}
