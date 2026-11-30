"use client";

import { useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useNow } from "@/hooks/use-now";
import { storyDay, type StoryGroup } from "@/lib/stories";

/** Display name and day label ("сегодня", "вчера", "28 ноя") for a story group. */
export function useStoryLabels() {
  const t = useTranslations("stories");
  const locale = useLocale();
  const now = useNow();

  const nameOf = useCallback(
    (group: StoryGroup) =>
      group.player ? (locale === "ru" && group.player.nameRu) || group.player.nameEn : `@${group.source}`,
    [locale],
  );

  const dayOf = useCallback(
    (group: StoryGroup) => {
      if (now === null) return "";
      const { kind, date } = storyDay(group.day, now);
      if (kind === "today") return t("today");
      if (kind === "yesterday") return t("yesterday");
      return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "short", timeZone: "UTC" })
        .format(date)
        .replace(".", "");
    },
    [now, locale, t],
  );

  const countOf = useCallback((group: StoryGroup) => t("count", { count: group.stories.length }), [t]);

  return { nameOf, dayOf, countOf, ready: now !== null };
}
