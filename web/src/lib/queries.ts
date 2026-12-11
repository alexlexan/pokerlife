import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { EventStatus, Festival, FestivalResult, Leaderboard, MarketDetail, MarketsPage, MonthPlayer, Player, PlayerFollowers, PlayerResult, PlayersCount, Story, Stream } from "@/types/api";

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

export const followersKey = (playerId: string) => ["followers", playerId] as const;

/** A player's live followers count (the profile itself is cached for minutes). */
export const playerFollowersQuery = (playerId: string, slug: string) =>
  queryOptions({
    queryKey: followersKey(playerId),
    queryFn: () =>
      apiFetchWithError<PlayerFollowers>(`/players/${encodeURIComponent(slug)}/followers`, undefined, { cache: "no-store" }),
    staleTime: 15 * 1000,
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
