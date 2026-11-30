"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Story } from "@/types/api";

export function useStories({ limit = 100, player }: { limit?: number; player?: string } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (player) params.set("player", player);
  return useQuery({
    queryKey: ["stories", limit, player ?? "all"],
    queryFn: () => apiFetch<Story[]>(`/stories?${params}`),
    staleTime: 2 * 60 * 1000,
  });
}
