"use client";

import { useLocale } from "next-intl";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { SeenAchievements, SeenAchievementsBody } from "@/types/api";
import { showcaseItems, type ShowcaseItem } from "../lib/achievement";
import { achievementsQuery, myAchievementsQuery, myQuestsQuery, unseenQuery } from "./queries";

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

/** Tiers reached but not announced yet; disabled for a guest. */
export const useUnseenAchievements = () => useQuery(unseenQuery(useAccessToken()));

/** Tell the API these were shown (POST /me/achievements/seen). No invalidation: the widget remembers what it showed. */
export const useMarkSeen = () => {
  const token = useAccessToken();
  return useMutation({
    retry: 2,
    mutationFn: (items: SeenAchievementsBody["items"]) =>
      apiFetchWithError<SeenAchievements>("/me/achievements/seen", token, { method: "POST", body: JSON.stringify({ items }) }),
  });
};
