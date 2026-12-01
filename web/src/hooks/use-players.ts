"use client";

import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { playerQuery, playerResultsQuery, playersPagesQuery, playersQuery } from "@/lib/queries";
import type { Player } from "@/types/api";

/** First page of the players list (top by earnings) — what the home page and server prefetch use. */
export function usePlayers() {
  return useQuery(playersQuery());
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

export function usePlayer(slug: string) {
  return useQuery(playerQuery(slug));
}

/** Full result history, fetched only once `enabled` (the «Show all» click). */
export function usePlayerResults(slug: string, online: boolean, enabled: boolean) {
  return useInfiniteQuery({ ...playerResultsQuery(slug, online), enabled });
}
