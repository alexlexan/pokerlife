// web/src/entities/viewer/api/use-my-profile.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyProfile } from "@/types/api";

export const MY_PROFILE_KEY = ["me", "profile"] as const;

/** The signed-in user's own profile; disabled for a guest. */
export const useMyProfile = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: MY_PROFILE_KEY,
    queryFn: () => apiFetchWithError<MyProfile>("/me/profile", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  });
};
