"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Festival } from "@/types/api";

export function useFestivals(status?: "UPCOMING" | "ONGOING" | "FINISHED") {
  return useQuery({
    queryKey: ["festivals", status ?? "all"],
    queryFn: () =>
      apiFetch<Festival[]>(status ? `/festivals?status=${status}` : "/festivals"),
    staleTime: 5 * 60 * 1000,
  });
}
