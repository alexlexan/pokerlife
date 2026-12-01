"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { authApiFetch } from "@/lib/api";
import type { Post } from "@/types/api";

export function useLike(postId: string) {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      if (!token) throw new Error("Not authenticated");
      return authApiFetch<{ liked: boolean; likeCount: number }>(
        `/posts/${postId}/like`,
        token,
        { method: "POST" },
      );
    },
    onMutate: async () => {
      // Cancel outgoing queries
      await queryClient.cancelQueries({ queryKey: ["posts"] });

      // Snapshot previous data
      const previousData = queryClient.getQueriesData<{ pages: Post[][] }>({ queryKey: ["posts"] });

      // Optimistic update across all post queries
      queryClient.setQueriesData<{ pages: Post[][]; pageParams: unknown[] }>(
        { queryKey: ["posts"] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page) =>
              page.map((p) =>
                p.id === postId
                  ? {
                      ...p,
                      likedByMe: !p.likedByMe,
                      likeCount: p.likedByMe ? p.likeCount - 1 : p.likeCount + 1,
                    }
                  : p,
              ),
            ),
          };
        },
      );

      return { previousData };
    },
    onError: (_err, _vars, context) => {
      // Rollback on error
      if (context?.previousData) {
        for (const [key, data] of context.previousData) {
          queryClient.setQueryData(key, data);
        }
      }
    },
  });
}
