"use client";

import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { rankByEarnings, usePlayersCount, usePlayersPages } from "@/entities/player";
import { useStreams } from "@/hooks/use-streams";
import { livePlayerSlugs } from "@/lib/derive";

export type PlayersTab = "all" | "live";

const matches = (names: (string | null)[], query: string) => names.some((n) => (n ?? "").toLowerCase().includes(query));

/**
 * The players list: a name search (asked of the server, deferred; loaded tiles filter at once), all / live now,
 * ranked by earnings, paged with `loadMore`. `total` counts every match, not only the pages loaded so far.
 */
export const usePlayersList = () => {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<PlayersTab>("all");
  const serverQuery = useDeferredValue(search.trim());
  const pages = usePlayersPages(serverQuery);
  const { data: count } = usePlayersCount(serverQuery);
  const { data: streams } = useStreams();

  const ranked = useMemo(() => rankByEarnings(pages.data?.pages.flat() ?? []), [pages.data]);
  const live = useMemo(() => livePlayerSlugs(streams ?? []), [streams]);
  const query = search.trim().toLowerCase();
  const visible = ranked.filter(
    (p) => (tab !== "live" || live.has(p.slug)) && (!query || matches([p.nameEn, p.nameRu], query)),
  );

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = pages;
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return {
    search,
    setSearch,
    tab,
    setTab,
    ranked,
    visible,
    live,
    total: Math.max(count?.total ?? 0, ranked.length),
    isLoading: pages.isLoading,
    isFetchingNextPage,
    loadMore,
  };
};
