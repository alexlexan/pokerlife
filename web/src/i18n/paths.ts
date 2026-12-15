import { hasLocale } from "next-intl";
import { routing } from "./routing";

export type SiteLocale = (typeof routing.locales)[number];

/** URL prefix of a locale: every page carries it (localePrefix "always"): "/en", "/ru". */
export const localePrefix = (locale: string): string => `/${locale}`;

/** The locale a site path is in, read from its prefix ("/ru/players" → ru); null when it has none. */
export const pathLocale = (path: string): SiteLocale | null => {
  const first = /^\/([^/?#]+)/.exec(path)?.[1];
  return hasLocale(routing.locales, first) ? first : null;
};

/**
 * The prefix to put in front of a link that should stay in `path`'s language: "" when `path` has none, so the
 * middleware picks the visitor's language (NEXT_LOCALE cookie, then the browser's).
 */
export const prefixOf = (path: string): string => {
  const locale = pathLocale(path);
  return locale ? localePrefix(locale) : "";
};
