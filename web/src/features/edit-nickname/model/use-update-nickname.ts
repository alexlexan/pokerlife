// web/src/features/edit-nickname/model/use-update-nickname.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import { MY_ACHIEVEMENTS_KEY } from "@/entities/achievement";
import { MY_PROFILE_KEY } from "@/entities/user";
import type { MyProfile } from "@/types/api";

export const useUpdateNickname = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (nickname: string) =>
      apiFetchWithError<MyProfile>("/me/profile", token, { method: "PATCH", body: JSON.stringify({ nickname }) }),
    onSuccess: (profile) => {
      track("profile_update", { field: "nickname" });
      qc.setQueryData(MY_PROFILE_KEY, profile);
      // names in comments / leaderboard / stakes are server data: refetch what is on screen
      // deliberate: names/avatars show in many server lists; only active queries refetch
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" });
      // the profile achievement (and the /me showcase) — a "me" key, so the line above skips it
      void qc.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
    },
  });
};
