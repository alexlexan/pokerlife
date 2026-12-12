"use client";

import { useCallback, useMemo, useState } from "react";
import { usePosts } from "@/entities/post";

/** all — the whole strip (players + X); players — only posts by players; mine — the accounts the viewer follows. */
export type StripTab = "all" | "players" | "mine";

/** The «Лента» strip's posts for the chosen tab and `loadMore` for the next page. */
export const usePlayerPosts = () => {
  const [tab, setTab] = useState<StripTab>("all");
  const query = usePosts({ from: tab === "players" ? "players" : "social", favorites: tab === "mine" });
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const posts = useMemo(() => data?.pages.flat() ?? [], [data]);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return {
    tab,
    setTab,
    posts,
    loadMore,
    isLoading: query.isLoading,
    isError: query.isError,
    hasNextPage,
    isFetchingNextPage,
  };
};
