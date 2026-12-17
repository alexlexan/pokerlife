// web/src/features/change-avatar/model/use-avatar.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiBase } from "@/lib/api-url";
import { ApiError, apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import { MY_ACHIEVEMENTS_KEY } from "@/entities/achievement";
import { MY_PROFILE_KEY } from "@/entities/user";
import type { MyProfile } from "@/types/api";
import { resizeAvatar } from "../lib/resize-avatar";

const useOnProfile = () => {
  const qc = useQueryClient();
  return (profile: MyProfile) => {
    qc.setQueryData(MY_PROFILE_KEY, profile);
    // deliberate: names/avatars show in many server lists; only active queries refetch
    void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    // the profile achievement (and the /me showcase) — a "me" key, so the line above skips it
    void qc.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
  };
};

export const useUploadAvatar = () => {
  const token = useAccessToken();
  const onProfile = useOnProfile();
  return useMutation({
    mutationFn: async (file: File) => {
      const body = await resizeAvatar(file);
      // raw body, not JSON: apiFetchWithError forces Content-Type: application/json
      const res = await fetch(`${apiBase()}/me/avatar`, {
        method: "PUT",
        headers: { "Content-Type": body.type || "image/webp", Authorization: `Bearer ${token}` },
        body,
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        throw new ApiError(res.status, err.error ?? null, err.message ?? null);
      }
      return (await res.json()) as MyProfile;
    },
    onSuccess: (profile) => {
      onProfile(profile);
      track("profile_update", { field: "avatar" });
    },
  });
};

export const useDeleteAvatar = () => {
  const token = useAccessToken();
  const onProfile = useOnProfile();
  return useMutation({
    mutationFn: () => apiFetchWithError<MyProfile>("/me/avatar", token, { method: "DELETE" }),
    onSuccess: (profile) => {
      onProfile(profile);
      track("profile_update", { field: "avatar" });
    },
  });
};
