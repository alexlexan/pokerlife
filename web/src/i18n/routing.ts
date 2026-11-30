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
