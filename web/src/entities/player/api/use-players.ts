"use client";

import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Player } from "@/types/api";
import { monthPlayersQuery, playerFollowersQuery, playerResultsQuery, playersCountQuery, playersPagesQuery, playersQuery } from "./queries";

/** «Игрок месяца» candidates, best first (the home page). */
export const useMonthPlayers = () => useQuery(monthPlayersQuery());

/**
 * The players list page by page. Without a search its first page is the prefetched `playersQuery`,
 * so the server-rendered list shows at once.
 */
export const usePlayersPages = (q: string) => {
  const qc = useQueryClient();
  return useInfiniteQuery({
    ...playersPagesQuery(q),
    initialData: () => {
      const first = q ? undefined : qc.getQueryData<Player[]>(playersQuery().queryKey);
      return first ? { pages: [first], pageParams: [undefined] } : undefined;
    },
    initialDataUpdatedAt: () => qc.getQueryState(playersQuery().queryKey)?.dataUpdatedAt,
    placeholderData: keepPreviousData, // keep the tiles while a new search loads
  });
};

/** How many players match `q` (all of them for ""); the previous number stays while a new search loads. */
export const usePlayersCount = (q: string) => useQuery({ ...playersCountQuery(q), placeholderData: keepPreviousData });

/** Full result history, fetched only once `enabled` (the «Show all» click). */
export const usePlayerResults = (slug: string, online: boolean, enabled: boolean) =>
  useInfiniteQuery({ ...playerResultsQuery(slug, online), enabled });

/**
 * A player's followers count, live: the profile is a cached page, so the number is re-read after hydration
 * (and moves ±1 on subscribe at once, see features/subscribe). `cached` — the page's own number until then.
 */
export const usePlayerFollowers = (player: { id: string; slug: string }, cached: number) => {
  const { data } = useQuery(playerFollowersQuery(player.id, player.slug));
  return data?.followersCount ?? cached;
};
