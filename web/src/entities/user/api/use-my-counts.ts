"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyCounts } from "@/types/api";

/** Badges of the /me tabs. */
export const useMyCounts = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: ["me", "counts"],
    queryFn: () => apiFetchWithError<MyCounts>("/me/counts", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 60_000,
  });
};
