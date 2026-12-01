import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ru"],
  defaultLocale: "ru",
  // Russian lives at the root (pokerlife.ru/players), English under /en.
  localePrefix: "as-needed",
  // hreflang/canonical come from page metadata (src/lib/seo.ts): a post without an English
  // translation must not advertise an /en alternate, which the middleware header would.
  alternateLinks: false,
});

/**
 * Default time zone for next-intl date formatting, the same on the server and in the browser so
 * hydration never mismatches. Components that need the viewer's own zone or UTC pass it explicitly.
 */
export const TIME_ZONE = "Europe/Moscow";
