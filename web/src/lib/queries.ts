import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { EventStatus, Festival, FestivalResult, Leaderboard, MarketDetail, MarketsPage, MonthPlayer, Player, PlayerFollowers, PlayerResult, PlayersCount, Post, PostStats, PostSummary, Story, Stream } from "@/types/api";
import { createStatsBatcher, followersKey, postStatsKey } from "@/lib/engagement";

/**
 * Query definitions shared by the client hooks and the server prefetch in pages.
 * The server passes `init` (e.g. `{ next: { revalidate: 60 } }`); the key never depends on it,
 * so the dehydrated server data lands exactly where the client hook looks for it.
 */

type FestivalStatus = EventStatus;

export const playersQuery = (init?: RequestInit) =>
  queryOptions({
    queryKey: ["players"],
    queryFn: () => apiFetch<Player[]>("/players", init),
    staleTime: 5 * 60 * 1000,
  });

/** How many players the list has in all (GET /players/count); `q` — the same name search as the list. */
export const playersCountQuery = (q: string, init?: RequestInit) =>
  queryOptions({
    queryKey: ["players", "count", q],
    queryFn: () => apiFetch<PlayersCount>(`/players/count${q ? `?q=${encodeURIComponent(q)}` : ""}`, init),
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
      return apiFetch<PlayerResult[]>(`/players/${encodeURIComponent(slug)}/results?${params}`);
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
  /** players — posts from players' own TG channels; news — everything else (see GET /posts). */
  from?: "players" | "news";
}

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

/** A player's live followers count (the profile itself is cached for minutes). */
export const playerFollowersQuery = (playerId: string, slug: string) =>
  queryOptions({
    queryKey: followersKey(playerId),
    queryFn: () =>
      apiFetchWithError<PlayerFollowers>(`/players/${encodeURIComponent(slug)}/followers`, undefined, { cache: "no-store" }),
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

export type MarketsTab = "open" | "closed" | "resolved" | "all";

/** Public market list (GET /markets). Not cached by tag: TTL only — pools move with every stake. */
export const marketsQuery = (status: MarketsTab, festival?: string, init?: RequestInit) =>
  queryOptions({
    queryKey: ["markets", status, festival ?? null],
    queryFn: () =>
      apiFetch<MarketsPage>(`/markets?status=${status}${festival ? `&festival=${encodeURIComponent(festival)}` : ""}`, init),
    staleTime: 15 * 1000,
    // The server snapshot (ISR, up to 30 s old) must not count as fresh: pools move with every stake.
    refetchOnMount: "always",
  });

export const marketQuery = (slug: string, init?: RequestInit) =>
  queryOptions({
    queryKey: ["market", slug],
    queryFn: () => apiFetchWithError<MarketDetail>(`/markets/${encodeURIComponent(slug)}`, undefined, init),
    staleTime: 15 * 1000,
    refetchOnMount: "always",
  });

export const leaderboardQuery = (init?: RequestInit) =>
  queryOptions({
    queryKey: ["leaderboard"],
    queryFn: () => apiFetch<Leaderboard>("/points/leaderboard", init),
    staleTime: 60 * 1000,
  });
