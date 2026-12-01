"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { postDetailQuery } from "@/lib/queries";
import { useRouter } from "@/i18n/navigation";
import { useAccessToken } from "./use-comments";

/** The full post (text, mentioned players, the viewer's like) for a card's summary. */
export function usePostDetail(slug: string) {
  return useQuery(postDetailQuery(slug, useAccessToken()));
}

/** Warm the full post and the modal route before the modal opens (card hover/focus). */
export function usePrefetchPost() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const token = useAccessToken();
  return useCallback(
    (slug: string) => {
      void queryClient.prefetchQuery(postDetailQuery(slug, token));
      router.prefetch(`/posts/${slug}`);
    },
    [queryClient, router, token],
  );
}
