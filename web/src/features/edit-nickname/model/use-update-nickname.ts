// web/src/features/edit-nickname/model/use-update-nickname.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { MY_PROFILE_KEY } from "@/entities/viewer";
import type { MyProfile } from "@/types/api";

export const useUpdateNickname = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (nickname: string) =>
      apiFetchWithError<MyProfile>("/me/profile", token, { method: "PATCH", body: JSON.stringify({ nickname }) }),
    onSuccess: (profile) => {
      qc.setQueryData(MY_PROFILE_KEY, profile);
      // names in comments / leaderboard / stakes are server data: refetch what is on screen
      // deliberate: names/avatars show in many server lists; only active queries refetch
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    },
  });
};
