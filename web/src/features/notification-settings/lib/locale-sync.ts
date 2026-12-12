// The once-per-visit PATCH that stores the browser's time zone (quiet hours) and the site language (notification texts).
import type { NotificationLocale, NotificationSettings, NotificationSettingsPatch } from "@/types/api";

type Saved = Pick<NotificationSettings, "timezone" | "locale">;

/** What differs from the saved settings, or null: nothing to send. `tz` null = the browser gave no zone. */
export const syncBody = (saved: Saved, tz: string | null, locale: NotificationLocale): NotificationSettingsPatch | null => {
  const body: NotificationSettingsPatch = {
    ...(tz && tz !== saved.timezone && { timezone: tz }),
    ...(locale !== saved.locale && { locale }),
  };
  return Object.keys(body).length ? body : null;
};

/** After a 400 (the API doesn't know the browser's zone): retry with the locale alone, or give up (null). */
export const localeOnly = (body: NotificationSettingsPatch): NotificationSettingsPatch | null =>
  body.locale ? { locale: body.locale } : null;
