"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyReferrals } from "@/types/api";

export const useMyReferrals = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: ["me", "referrals"],
    queryFn: () => apiFetchWithError<MyReferrals>("/me/referrals", token, { cache: "no-store" }),
    enabled: !!token,
  });
};
