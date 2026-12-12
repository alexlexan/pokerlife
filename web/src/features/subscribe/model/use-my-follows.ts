"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyFollows } from "@/types/api";
import { MY_FOLLOWS_KEY } from "./cache";

/** Tab «Подписки»: my follows as cards + suggestions (GET /me/subscriptions); disabled for a guest. */
export const useMyFollows = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: MY_FOLLOWS_KEY,
    queryFn: () => apiFetchWithError<MyFollows>("/me/subscriptions", token, { cache: "no-store" }),
    enabled: !!token,
  });
};
