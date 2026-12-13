// web/src/entities/achievement/api/queries.ts — GET /achievements (public; also prefetched on the server) and GET /me/achievements.
import { queryOptions } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { Achievements, MyAchievements, MyQuests } from "@/types/api";

export const ACHIEVEMENTS_KEY = ["achievements"] as const;
export const MY_ACHIEVEMENTS_KEY = ["me", "achievements"] as const;
export const MY_QUESTS_KEY = ["me", "quests"] as const;

/** The catalog changes only with a deploy. The server passes `init`; the key never depends on it. */
export const achievementsQuery = (init?: RequestInit) =>
  queryOptions({ queryKey: ACHIEVEMENTS_KEY, queryFn: () => apiFetch<Achievements>("/achievements", init), staleTime: 10 * 60 * 1000 });

/** My progress; the first call also counts my past activity on the server. staleTime 0: every mount refetches, so a page
 *  never draws progress from before the last action (actions also invalidate MY_ACHIEVEMENTS_KEY). */
export const myAchievementsQuery = (token: string | undefined) =>
  queryOptions({
    queryKey: MY_ACHIEVEMENTS_KEY,
    queryFn: () => apiFetchWithError<MyAchievements>("/me/achievements", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 0,
  });

/** My taken quests: the trackers on post/stream/learn pages mark only these. Changes on «Взять» / «Отказаться» (and when
 *  a quest finishes): those invalidate it. */
export const myQuestsQuery = (token: string | undefined) =>
  queryOptions({
    queryKey: MY_QUESTS_KEY,
    queryFn: () => apiFetchWithError<MyQuests>("/me/quests", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
