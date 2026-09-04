"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Story } from "@/types/api";

export function useStories(limit = 30) {
  return useQuery({
    queryKey: ["stories", limit],
    queryFn: () => apiFetch<Story[]>(`/stories?limit=${limit}`),
    staleTime: 2 * 60 * 1000,
  });
}
