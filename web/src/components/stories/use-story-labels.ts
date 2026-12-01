"use client";

import { useCallback } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useNow } from "@/hooks/use-now";
import { localName } from "@/lib/derive";
import { formatDate } from "@/lib/format";
import { storyDay, type StoryGroup } from "@/lib/stories";

/** Display name and day label ("сегодня", "вчера", "28 ноя") for a story group. */
export function useStoryLabels() {
  const t = useTranslations("stories");
  const locale = useLocale();
  const format = useFormatter();
  const now = useNow();

  const nameOf = useCallback(
    (group: StoryGroup) =>
      group.player ? localName(group.player, locale) : `@${group.source}`,
    [locale],
  );

  const dayOf = useCallback(
    (group: StoryGroup) => {
      if (now === null) return "";
      const { kind, date } = storyDay(group.day, now);
      if (kind === "today") return t("today");
      if (kind === "yesterday") return t("yesterday");
      // Story days are calendar keys (00:00 UTC), so the label is the UTC day.
      return formatDate(format, date, { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");
    },
    [now, format, t],
  );

  const countOf = useCallback((group: StoryGroup) => t("count", { count: group.stories.length }), [t]);

  return { nameOf, dayOf, countOf, ready: now !== null };
}
