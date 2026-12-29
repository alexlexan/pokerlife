import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ru"],
  defaultLocale: "en",
  // Every page carries its language: /en/players, /ru/players. The bare root is sent to the
  // visitor's language below; any other unprefixed link permanently to English (lib/unprefixed.ts).
  localePrefix: "always",
  // hreflang/canonical come from page metadata (src/lib/seo.ts): a post without an English
  // translation must not advertise an /en alternate, which the middleware header would.
  alternateLinks: false,
  // The root goes to the NEXT_LOCALE cookie's language, else Accept-Language's, else English (crawlers come
  // without the header). Choosing a language in the switcher writes NEXT_LOCALE, which beats the browser's language from
  // then on (next-intl sets it only when the choice differs from Accept-Language).
  localeDetection: true,
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});

/**
 * Default time zone for next-intl date formatting, the same on the server and in the browser so
 * hydration never mismatches. Components that need the viewer's own zone or UTC pass it explicitly.
 */
export const TIME_ZONE = "Europe/Moscow";
