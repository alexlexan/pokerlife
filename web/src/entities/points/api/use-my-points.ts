"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyPoints } from "@/types/api";

export const MY_POINTS_KEY = ["me", "points"] as const;

export const useMyPoints = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: MY_POINTS_KEY,
    queryFn: () => apiFetchWithError<MyPoints>("/me/points", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 30 * 1000,
  });
};
