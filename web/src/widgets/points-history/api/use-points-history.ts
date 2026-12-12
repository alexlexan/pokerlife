"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { PointsHistory } from "@/types/api";

export const usePointsHistory = (pageSize = 6) => {
  const token = useAccessToken();
  return useInfiniteQuery({
    queryKey: ["me", "points-history", pageSize],
    queryFn: ({ pageParam }) =>
      apiFetchWithError<PointsHistory>(`/me/points/history?limit=${pageSize}${pageParam ? `&cursor=${pageParam}` : ""}`, token, { cache: "no-store" }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!token,
  });
};
