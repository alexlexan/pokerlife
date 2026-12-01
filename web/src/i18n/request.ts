import { getRequestConfig } from "next-intl/server";
import { TIME_ZONE, routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;

  if (!locale || !routing.locales.includes(locale as "en" | "ru")) {
    locale = routing.defaultLocale;
  }

  return {
    locale,
    timeZone: TIME_ZONE,
    // No global `now`: next-intl then reads the clock per request on the server (getNow), and a
    // fixed value here would be frozen into cached pages. Relative times in this app come from our
    // own `useNow` hook (null until mounted), so no next-intl `relativeTime` falls back to the clock.
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
