"use client";

import { useCallback, useMemo, useState } from "react";
import { usePosts } from "@/entities/post";

/** Players' own posts (all, or only the players the viewer follows) and `loadMore` for the next page. */
export const usePlayerPosts = () => {
  const [mine, setMine] = useState(false);
  const query = usePosts({ from: "players", favorites: mine });
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const posts = useMemo(() => data?.pages.flat() ?? [], [data]);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return {
    mine,
    setMine,
    posts,
    loadMore,
    isLoading: query.isLoading,
    isError: query.isError,
    hasNextPage,
    isFetchingNextPage,
  };
};
