"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Player, PlayerDetail } from "@/types/api";

export function usePlayers() {
  return useQuery({
    queryKey: ["players"],
    queryFn: () => apiFetch<Player[]>("/players"),
    staleTime: 5 * 60 * 1000,
  });
}

export function usePlayer(slug: string) {
  return useQuery({
    queryKey: ["player", slug],
    queryFn: () => apiFetch<PlayerDetail>(`/players/${slug}`),
    staleTime: 5 * 60 * 1000,
  });
}
