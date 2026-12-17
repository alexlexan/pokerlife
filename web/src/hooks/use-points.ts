"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { MY_POINTS_KEY } from "@/entities/points";
import { ApiError, apiFetchWithError } from "@/lib/api";
import type { MyPoints, MyStakes, StakePlaced } from "@/types/api";
import { track } from "@/shared/lib/analytics";

function useToken(): string | undefined {
  const { data: session } = useSession();
  return session?.accessToken;
}

export function useMyStakes(market?: string) {
  const token = useToken();
  return useQuery({
    queryKey: ["me", "stakes", market ?? null],
    queryFn: () => apiFetchWithError<MyStakes>(`/me/stakes${market ? `?market=${encodeURIComponent(market)}` : ""}`, token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 15 * 1000,
  });
}

/** One requestId per click: the caller passes `newRequestId()` to each mutate(); a retry of the same mutate() reuses it, so a stake is never charged twice. */
export function usePlaceStake(slug: string) {
  const token = useToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { outcomeId: string; amount: number; requestId: string }) =>
      apiFetchWithError<StakePlaced>(`/markets/${encodeURIComponent(slug)}/stakes`, token, {
        method: "POST",
        body: JSON.stringify(v),
      }),
    onSuccess: (r, v) => {
      track("place_prediction", { market_id: slug, value: v.amount });
      qc.setQueryData<MyPoints>(MY_POINTS_KEY, (old) => (old ? { ...old, points: r.balance } : old));
      void qc.invalidateQueries({ queryKey: ["me"] });
      void qc.invalidateQueries({ queryKey: ["market", slug] });
      void qc.invalidateQueries({ queryKey: ["markets"] });
    },
    onError: (e) => {
      const code = e instanceof ApiError ? e.code : null;
      // the page showed a stale state: refetch what the error says is out of date
      if (code === "market_closed") {
        void qc.invalidateQueries({ queryKey: ["market", slug] });
        void qc.invalidateQueries({ queryKey: ["markets"] });
      }
      if (code === "not_enough_points") void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
    },
  });
}
