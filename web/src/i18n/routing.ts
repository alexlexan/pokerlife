import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ru"],
  defaultLocale: "ru",
  // Russian lives at the root (poker-loop.com/players), English under /en.
  localePrefix: "as-needed",
  // hreflang/canonical come from page metadata (src/lib/seo.ts): a post without an English
  // translation must not advertise an /en alternate, which the middleware header would.
  alternateLinks: false,
  // The URL alone decides the language: no Accept-Language/cookie redirect from / to /en
  // (crawlers sending English headers must still index the Russian root).
  localeDetection: false,
});

/**
 * Default time zone for next-intl date formatting, the same on the server and in the browser so
 * hydration never mismatches. Components that need the viewer's own zone or UTC pass it explicitly.
 */
export const TIME_ZONE = "Europe/Moscow";
