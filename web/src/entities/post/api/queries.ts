import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { Post, PostStats, PostSummary } from "@/types/api";
import { createStatsBatcher, postStatsKey } from "../model/engagement";

/**
 * Post queries shared by the client hooks and the server prefetch in pages (`init`, e.g. `{ next: { revalidate: 60 } }`,
 * never changes the key, so dehydrated server data lands exactly where the client hook looks for it).
 */

export type PostsFilters = {
  category?: string;
  playerId?: string;
  favorites?: boolean;
  /** social — the «Лента» strip (players' TG channels + all X posts); players — players' posts only; news — the rest
   * (see GET /posts). */
  from?: "social" | "players" | "news";
};

// 18 = full rows in the 2- and 3-column grids; small enough for a fast first HTML.
const POSTS_PAGE = 18;

/**
 * Feed pages: summaries in the page language, the same for everyone (cacheable) — so the key does not carry the
 * auth state and the server-rendered guest page is reused when the session appears (no second request).
 * Only "following" is per user: it needs the token and waits for it. Counters and the viewer's like are read
 * live per post (postStatsQuery). Everything that patches the feed matches the `["posts"]` prefix.
 */
export const postsQuery = (filters: PostsFilters, locale: string, token: string | undefined, init?: RequestInit) =>
  infiniteQueryOptions({
    queryKey: ["posts", filters, locale],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(POSTS_PAGE), lang: locale === "en" ? "en" : "ru" });
      if (filters.category) params.set("category", filters.category);
      if (filters.playerId) params.set("playerId", filters.playerId);
      if (filters.favorites) params.set("favorites", "true");
      if (filters.from) params.set("from", filters.from);
      if (pageParam) params.set("cursor", pageParam);
      const headers: Record<string, string> = {};
      if (token && filters.favorites) headers["Authorization"] = `Bearer ${token}`;
      return apiFetch<PostSummary[]>(`/posts?${params}`, { ...init, headers });
    },
    enabled: !filters.favorites || Boolean(token),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.length === POSTS_PAGE ? lastPage[lastPage.length - 1].id : undefined),
    staleTime: 2 * 60 * 1000,
  });

/** Every card's stats lookup in one tick → one GET /posts/stats (never cached: `no-store`). */
const loadStats = createStatsBatcher(async (ids, token) => {
  const { stats } = await apiFetchWithError<PostStats>(`/posts/stats?ids=${ids.map(encodeURIComponent).join(",")}`, token, {
    cache: "no-store",
  });
  return stats;
});

/** Live likes/comments of one post + the viewer's like (batched with every other post on screen). */
export const postStatsQuery = (postId: string, token: string | undefined) =>
  queryOptions({
    queryKey: postStatsKey(postId, Boolean(token)),
    queryFn: () => loadStats(postId, token),
    staleTime: 15 * 1000,
  });

/**
 * One full post (GET /posts/:slug): the modal and the post page. Not under ["posts"] — those are feed pages;
 * the like/comment hooks patch this key separately.
 */
export const postDetailQuery = (slug: string, token: string | undefined) =>
  queryOptions({
    queryKey: ["post", slug, Boolean(token)],
    queryFn: () => apiFetchWithError<Post>(`/posts/${encodeURIComponent(slug)}`, token),
    staleTime: 30 * 1000,
  });
