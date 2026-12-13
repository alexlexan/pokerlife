"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { MY_POINTS_HISTORY_KEY } from "@/entities/points";
import type { PointsHistory } from "@/types/api";

export const usePointsHistory = (pageSize = 6) => {
  const token = useAccessToken();
  return useInfiniteQuery({
    queryKey: [...MY_POINTS_HISTORY_KEY, pageSize],
    queryFn: ({ pageParam }) =>
      apiFetchWithError<PointsHistory>(`/me/points/history?limit=${pageSize}${pageParam ? `&cursor=${pageParam}` : ""}`, token, { cache: "no-store" }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!token,
  });
};
