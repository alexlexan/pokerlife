"use client";

import { useLocale } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { useAccessToken } from "@/shared/api";
import { showcaseItems, type ShowcaseItem } from "../lib/achievement";
import { achievementsQuery, myAchievementsQuery, myQuestsQuery } from "./queries";

/** `enabled: false` — a page that may not need it (the quest plate) skips the fetch. */
export const useAchievements = (enabled = true) => useQuery({ ...achievementsQuery(), enabled });

/** Waits for the session: disabled for a guest. */
export const useMyAchievements = () => useQuery(myAchievementsQuery(useAccessToken()));

/** My taken quests (GET /me/quests); disabled for a guest. */
export const useMyQuests = () => useQuery(myQuestsQuery(useAccessToken()));

/** My best medals (up to 3, the API picks them); empty for a guest or while loading. */
export const useShowcase = (): ShowcaseItem[] => {
  const locale = useLocale();
  const { data: catalog } = useAchievements();
  const { data: mine } = useMyAchievements();
  return catalog && mine ? showcaseItems(catalog.items, mine, locale) : [];
};
