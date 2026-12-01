"use client";

import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { monthPlayersQuery, playerResultsQuery, playersPagesQuery, playersQuery } from "@/lib/queries";
import type { Player } from "@/types/api";

/** «Игрок месяца» candidates, best first (the home page). */
export function useMonthPlayers() {
  return useQuery(monthPlayersQuery());
}

/**
 * The players list page by page. Without a search its first page is the prefetched `playersQuery`,
 * so the server-rendered list shows at once.
 */
export function usePlayersPages(q: string) {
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
}

/** Full result history, fetched only once `enabled` (the «Show all» click). */
export function usePlayerResults(slug: string, online: boolean, enabled: boolean) {
  return useInfiniteQuery({ ...playerResultsQuery(slug, online), enabled });
}
