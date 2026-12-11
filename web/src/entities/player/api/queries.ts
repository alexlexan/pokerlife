import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { MonthPlayer, Player, PlayerFollowers, PlayerResult, PlayersCount } from "@/types/api";

/**
 * Player queries shared by the client hooks and the server prefetch in pages (`init` never changes the key,
 * so dehydrated server data lands exactly where the client hook looks for it).
 */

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

export const followersKey = (playerId: string) => ["followers", playerId] as const;

/** A player's live followers count (the profile itself is cached for minutes). */
export const playerFollowersQuery = (playerId: string, slug: string) =>
  queryOptions({
    queryKey: followersKey(playerId),
    queryFn: () =>
      apiFetchWithError<PlayerFollowers>(`/players/${encodeURIComponent(slug)}/followers`, undefined, { cache: "no-store" }),
    staleTime: 15 * 1000,
  });
