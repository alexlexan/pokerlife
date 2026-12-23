import type { Metadata } from "next";
import { localePrefix } from "@/i18n/paths";
import { routing } from "@/i18n/routing";

export type Locale = (typeof routing.locales)[number];

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://poker-loop.com").replace(/\/$/, "");
export const SITE_NAME = "PokerLoop";
/** Our YouTube channel (English). */
export const YOUTUBE_URL = "https://www.youtube.com/channel/UCy4-YKv8LifefBWPo47B9Ug";
/** What the site is, in English, for structured data (search engines and AI assistants read it); public/llms.txt says the same at length. */
export const SITE_ABOUT =
  "PokerLoop is an international poker media site in English and Russian: news, player profiles with live results, the tournament and festival calendar, live streams and poker lessons, plus a social feed of posts from the players themselves.";

export const OG_LOCALE: Record<Locale, string> = { ru: "ru_RU", en: "en_US" };

/** Path as the router serves it: "/players" → "/ru/players" or "/en/players"; "/" → "/ru", "/en". */
export function localePath(path: string, locale: Locale): string {
  return `${localePrefix(locale)}${path === "/" ? "" : path}`;
}

/** A link that stays on this site (relative, an anchor, or our host with/without www): open it in the same tab. */
export function isInternalHref(href: string | undefined, site: string = SITE_URL): boolean {
  if (!href) return false;
  if (href.startsWith("//")) return false;
  if (!/^[a-z][a-z\d+.-]*:/i.test(href)) return true;
  try {
    const url = new URL(href);
    const host = (h: string) => h.toLowerCase().replace(/^www\./, "");
    return /^https?:$/.test(url.protocol) && host(url.hostname) === host(new URL(site).hostname);
  } catch {
    return false;
  }
}

/**
 * An internal link as a route for the i18n `Link`: our absolute URL loses its origin, a locale prefix
 * ("/en/players") becomes an explicit `locale` (so Link doesn't prefix it twice); a bare path
 * ("/players/x") gets no locale and Link keeps the reader's current one.
 * Null for external links and for internal ones that aren't root-relative paths (anchors, "?q", "a/b"),
 * which stay plain <a>.
 */
export function internalRoute(
  href: string | undefined,
  site: string = SITE_URL,
): { href: string; locale?: Locale } | null {
  if (!href || !isInternalHref(href, site)) return null;
  let path = href;
  if (/^[a-z][a-z\d+.-]*:/i.test(href)) {
    const url = new URL(href);
    path = url.pathname + url.search + url.hash;
  }
  if (!path.startsWith("/")) return null;
  const m = path.match(/^\/([^/?#]+)(?=$|[/?#])/);
  const first = m?.[1];
  if (first && (routing.locales as readonly string[]).includes(first)) {
    const rest = path.slice(first.length + 1);
    return { href: rest.startsWith("/") ? rest : `/${rest}`, locale: first as Locale };
  }
  return { href: path };
}

export function absoluteUrl(path: string, locale: Locale): string {
  return `${SITE_URL}${localePath(path, locale)}`;
}

/**
 * canonical + hreflang for a page that exists in `available` locales.
 * A locale outside `available` (e.g. /en for an untranslated post) points its canonical at an available one.
 */
export function alternates(
  path: string,
  locale: Locale,
  available: readonly Locale[] = routing.locales,
): Metadata["alternates"] {
  const own = available.includes(locale) ? locale : available.includes(routing.defaultLocale) ? routing.defaultLocale : available[0];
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
