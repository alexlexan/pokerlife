import { routing } from "@/i18n/routing";

/**
 * Unprefixed paths that keep going to the visitor's own language (next-intl, a temporary redirect): the root and old
 * invite links `/r/<code>`.
 */
const BY_VISITOR = /^\/(r\/.*)?$/;
const PREFIXED = new RegExp(`^/(${routing.locales.join("|")})(/|$)`, "i");

/**
 * Where an unprefixed URL lives for good: `/learn/omaha` → `/en/learn/omaha`; null = not ours to redirect. Permanent and
 * the same for everyone: behind next-intl's temporary redirect Google kept both URLs in the index, competing.
 */
export const permanentPath = (pathname: string): string | null =>
  BY_VISITOR.test(pathname) || PREFIXED.test(pathname) ? null : `/${routing.defaultLocale}${pathname}`;
