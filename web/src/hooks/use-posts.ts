"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { apiFetch } from "@/lib/api";
import type { Post } from "@/types/api";

interface PostsFilters {
  category?: string;
  playerId?: string;
  favorites?: boolean;
}

export function usePosts(filters: PostsFilters = {}) {
  const { data: session } = useSession();
  const token = (session as any)?.accessToken as string | undefined;

  return useInfiniteQuery({
    queryKey: ["posts", filters],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "50" });
      if (filters.category) params.set("category", filters.category);
      if (filters.playerId) params.set("playerId", filters.playerId);
      if (filters.favorites) params.set("favorites", "true");
      if (pageParam) params.set("cursor", pageParam);
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      return apiFetch<Post[]>(`/posts?${params}`, { headers });
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.length === 50 ? lastPage[lastPage.length - 1].id : undefined,
    staleTime: 2 * 60 * 1000,
  });
}
