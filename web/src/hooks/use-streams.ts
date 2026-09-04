"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Stream } from "@/types/api";

export function useStreams() {
  return useQuery({
    queryKey: ["streams"],
    queryFn: () => apiFetch<Stream[]>("/streams"),
    staleTime: 2 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}
