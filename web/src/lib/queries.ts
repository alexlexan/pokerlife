import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { Festival, FestivalResult, MonthPlayer, Player, PlayerDetail, PlayerResult, Post, PostSummary, Story, Stream } from "@/types/api";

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

/** «Игрок месяца» (GET /players/month): top players by this month's live prizes across all players. */
export const monthPlayersQuery = (init?: RequestInit) =>
  queryOptions({
    queryKey: ["players", "month"],
    queryFn: () => apiFetch<MonthPlayer[]>("/players/month", init),
    staleTime: 5 * 60 * 1000,
  });

/** Page size of GET /players (its default, so `playersQuery` is exactly the first page). */
export const PLAYERS_PAGE = 60;

/** Players list by earnings, page by page; `q` searches the names on the server. */
export const playersPagesQuery = (q: string) =>
  infiniteQueryOptions({
    queryKey: ["players", "pages", q],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(PLAYERS_PAGE) });
      if (q) params.set("q", q);
      if (pageParam) params.set("cursor", pageParam);
      return apiFetch<Player[]>(`/players?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.length === PLAYERS_PAGE ? lastPage[lastPage.length - 1].id : undefined),
    staleTime: 5 * 60 * 1000,
  });

const RESULTS_PAGE = 100;

/** A player's whole result history (the profile itself carries only the last 2 years). */
export const playerResultsQuery = (slug: string, online = false) =>
  infiniteQueryOptions({
    queryKey: ["player", slug, "results", online],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(RESULTS_PAGE), online: String(online) });
      if (pageParam) params.set("cursor", pageParam);
      return apiFetch<PlayerResult[]>(`/players/${slug}/results?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.length === RESULTS_PAGE ? lastPage[lastPage.length - 1].id : undefined),
    staleTime: 5 * 60 * 1000,
  });

/** One festival event's full results table (the festival page carries its top 20). */
export const eventResultsQuery = (festivalSlug: string, eventSlug: string) =>
  infiniteQueryOptions({
    queryKey: ["festival", festivalSlug, "results", eventSlug],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(RESULTS_PAGE) });
      if (pageParam) params.set("cursor", pageParam);
      return apiFetch<FestivalResult[]>(
        `/festivals/${encodeURIComponent(festivalSlug)}/events/${encodeURIComponent(eventSlug)}/results?${params}`,
      );
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.length === RESULTS_PAGE ? lastPage[lastPage.length - 1].id : undefined),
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

// 18 = full rows in the 2- and 3-column grids; small enough for a fast first HTML.
const POSTS_PAGE = 18;

/** Which of these posts the viewer liked (GET /posts/likes, auth). */
async function likedIds(ids: string[], token: string): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const { liked } = await apiFetch<{ liked: string[] }>(`/posts/likes?ids=${ids.map(encodeURIComponent).join(",")}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return new Set(liked);
}

/**
 * Feed pages: summaries in the page language. The list itself goes without a token (the same for everyone,
 * cacheable) except for "following", which the API resolves per user; a signed-in viewer's `likedByMe`
 * is merged in from GET /posts/likes for the page. The key carries the auth state, so a guest page (what the
 * server renders) is never reused for a user. Everything that patches the feed matches the `["posts"]` prefix.
 */
export const postsQuery = (filters: PostsFilters, locale: string, token: string | undefined, init?: RequestInit) =>
  infiniteQueryOptions({
    queryKey: ["posts", filters, locale, token ? "user" : "guest"],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(POSTS_PAGE), lang: locale === "en" ? "en" : "ru" });
      if (filters.category) params.set("category", filters.category);
      if (filters.playerId) params.set("playerId", filters.playerId);
      if (filters.favorites) params.set("favorites", "true");
      if (pageParam) params.set("cursor", pageParam);
      const headers: Record<string, string> = {};
      if (token && filters.favorites) headers["Authorization"] = `Bearer ${token}`;
      const page = await apiFetch<PostSummary[]>(`/posts?${params}`, { ...init, headers });
      if (!token) return page;
      // Likes are a decoration: an expired token must not take the feed down with it.
      const liked = await likedIds(page.map((p) => p.id), token).catch(() => new Set<string>());
      return page.map((p) => ({ ...p, likedByMe: liked.has(p.id) }));
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.length === POSTS_PAGE ? lastPage[lastPage.length - 1].id : undefined),
    staleTime: 2 * 60 * 1000,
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
