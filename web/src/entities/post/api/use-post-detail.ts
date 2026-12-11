"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { useAccessToken } from "@/shared/api";
import { postHref } from "../lib/post-href";
import { postDetailQuery } from "./queries";

/** The full post (text, mentioned players, the viewer's like) for a card's summary. */
export const usePostDetail = (slug: string) => useQuery(postDetailQuery(slug, useAccessToken()));

/** Warm the full post and the modal route before the modal opens (card hover/focus). */
export const usePrefetchPost = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const token = useAccessToken();
  return useCallback(
    (slug: string) => {
      void queryClient.prefetchQuery(postDetailQuery(slug, token));
      router.prefetch(postHref(slug));
    },
    [queryClient, router, token],
  );
};
