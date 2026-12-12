"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyMarkets } from "@/types/api";

export const useMyMarkets = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: ["me", "predictions"],
    queryFn: () => apiFetchWithError<MyMarkets>("/me/predictions", token, { cache: "no-store" }),
    enabled: !!token,
  });
};
