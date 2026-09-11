"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Post } from "@/types/api";

interface PostsFilters {
  category?: string;
  playerId?: string;
}

export function usePosts(filters: PostsFilters = {}) {
  return useInfiniteQuery({
    queryKey: ["posts", filters],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "50" });
      if (filters.category) params.set("category", filters.category);
      if (filters.playerId) params.set("playerId", filters.playerId);
      if (pageParam) params.set("cursor", pageParam);
      return apiFetch<Post[]>(`/posts?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length === 50 ? lastPage[lastPage.length - 1].id : undefined,
    staleTime: 2 * 60 * 1000,
  });
}
