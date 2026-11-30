import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Festival, Player, PlayerDetail, Post, Story, Stream } from "@/types/api";

/**
 * Query definitions shared by the client hooks and the server prefetch in pages.
 * The server passes `init` (e.g. `{ next: { revalidate: 60 } }`); the key never depends on it,
 * so the dehydrated server data lands exactly where the client hook looks for it.
 */

type FestivalStatus = "UPCOMING" | "ONGOING" | "FINISHED";

export const playersQuery = (init?: RequestInit) =>
  queryOptions({
    queryKey: ["players"],
    queryFn: () => apiFetch<Player[]>("/players", init),
    staleTime: 5 * 60 * 1000,
  });

export const playerQuery = (slug: string, init?: RequestInit) =>
  queryOptions({
    queryKey: ["player", slug],
    queryFn: () => apiFetch<PlayerDetail>(`/players/${slug}`, init),
    staleTime: 5 * 60 * 1000,
  });

export const festivalsQuery = (status?: FestivalStatus, init?: RequestInit) =>
  queryOptions({
    queryKey: ["festivals", status ?? "all"],
    queryFn: () => apiFetch<Festival[]>(status ? `/festivals?status=${status}` : "/festivals", init),
    staleTime: 5 * 60 * 1000,
  });

export const streamsQuery = (init?: RequestInit) =>
  queryOptions({
    queryKey: ["streams"],
    queryFn: () => apiFetch<Stream[]>("/streams", init),
    staleTime: 2 * 60 * 1000,
  });

export const storiesQuery = ({ limit = 100, player }: { limit?: number; player?: string } = {}, init?: RequestInit) => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (player) params.set("player", player);
  return queryOptions({
    queryKey: ["stories", limit, player ?? "all"],
    queryFn: () => apiFetch<Story[]>(`/stories?${params}`, init),
    staleTime: 2 * 60 * 1000,
  });
};

export interface PostsFilters {
  category?: string;
  playerId?: string;
  favorites?: boolean;
}

const POSTS_PAGE = 50;

/**
 * Feed pages. The key carries the auth state: a guest page (what the server renders) has no
 * `likedByMe`, so a signed-in user must not reuse it. Everything that patches the feed
 * matches on the `["posts"]` prefix, so it reaches both variants.
 */
export const postsQuery = (filters: PostsFilters, token: string | undefined, init?: RequestInit) =>
  infiniteQueryOptions({
    queryKey: ["posts", filters, token ? "user" : "guest"],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(POSTS_PAGE) });
      if (filters.category) params.set("category", filters.category);
      if (filters.playerId) params.set("playerId", filters.playerId);
      if (filters.favorites) params.set("favorites", "true");
      if (pageParam) params.set("cursor", pageParam);
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      return apiFetch<Post[]>(`/posts?${params}`, { ...init, headers });
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.length === POSTS_PAGE ? lastPage[lastPage.length - 1].id : undefined),
    staleTime: 2 * 60 * 1000,
  });
