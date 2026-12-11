"use client";

import { useCallback, useMemo, useState } from "react";
import { usePosts } from "@/entities/post";

export type FeedFilter = { category?: string; favorites: boolean };

/**
 * The news feed (players' own TG posts live in their strip above): the chosen filter, its posts and `loadMore`,
 * which asks for the next page only when there is one and none is on its way.
 */
export const useFeed = () => {
  const [filter, setFilter] = useState<FeedFilter>({ favorites: false });
  const query = usePosts({ category: filter.category, favorites: filter.favorites, from: "news" });
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  const posts = useMemo(() => data?.pages.flat() ?? [], [data]);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return {
    filter,
    setFilter,
    /** Identifies the filter: the list key for prev/next and for the grid's chunks. */
    feedKey: `${filter.category ?? ""}:${filter.favorites}`,
    posts,
    loadMore,
    isLoading: query.isLoading,
    isError: query.isError,
    hasNextPage,
    isFetchingNextPage,
  };
};
