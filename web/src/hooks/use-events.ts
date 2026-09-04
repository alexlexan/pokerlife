"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Event } from "@/types/api";

export function useEvents(status?: "UPCOMING" | "ONGOING" | "FINISHED") {
  return useQuery({
    queryKey: ["events", status ?? "all"],
    queryFn: () =>
      apiFetch<Event[]>(status ? `/events?status=${status}` : "/events"),
    staleTime: 5 * 60 * 1000,
  });
}
