"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MY_ACHIEVEMENTS_KEY } from "@/entities/achievement";
import { MY_POINTS_HISTORY_KEY, MY_POINTS_KEY } from "@/entities/points";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import type { Checkin, MyPoints } from "@/types/api";

export const useCheckin = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetchWithError<Checkin>("/me/checkin", token, { method: "POST" }),
    onSuccess: (r) => {
      track("daily_checkin", {});
      qc.setQueryData<MyPoints>(MY_POINTS_KEY, (old) => (old ? { ...old, points: r.points, checkinAvailable: false } : old));
      void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
      void qc.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
      void qc.invalidateQueries({ queryKey: MY_POINTS_HISTORY_KEY });
    },
  });
};
