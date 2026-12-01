"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { eventResultsQuery, festivalsQuery } from "@/lib/queries";

export function useFestivals(status?: "UPCOMING" | "ONGOING" | "FINISHED") {
  return useQuery(festivalsQuery(status));
}

/** A festival event's full results table, fetched only once `enabled` (the «Show all» click). */
export function useEventResults(festivalSlug: string, eventSlug: string, enabled: boolean) {
  return useInfiniteQuery({ ...eventResultsQuery(festivalSlug, eventSlug), enabled });
}
