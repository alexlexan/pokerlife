"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { authApiFetch } from "@/lib/api";
import type { Post, PostSummary } from "@/types/api";

type Feed = { pages: PostSummary[][]; pageParams: unknown[] };
type LikeState = { liked: boolean; likeCount: number };
type Patch = (p: { likedByMe?: boolean; likeCount: number }) => LikeState;

/** Apply `patch` to the post in every feed page (["posts"]) and every full-post cache (["post"]). */
function patchPost(queryClient: QueryClient, postId: string, patch: Patch) {
  const apply = <T extends { id: string; likedByMe?: boolean; likeCount: number }>(p: T): T => {
    if (p.id !== postId) return p;
    const { liked, likeCount } = patch(p);
    return { ...p, likedByMe: liked, likeCount };
  };
  queryClient.setQueriesData<Feed>({ queryKey: ["posts"] }, (old) =>
    old?.pages ? { ...old, pages: old.pages.map((page) => (Array.isArray(page) ? page.map(apply) : page)) } : old,
  );
  queryClient.setQueriesData<Post>({ queryKey: ["post"] }, (old) => (old?.id ? apply(old) : old));
}

export function useLike(postId: string) {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      if (!token) throw new Error("Not authenticated");
      return authApiFetch<LikeState>(`/posts/${postId}/like`, token, { method: "POST" });
    },
    onMutate: async () => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["posts"] }),
        queryClient.cancelQueries({ queryKey: ["post"] }),
      ]);
      const previous = [
        ...queryClient.getQueriesData({ queryKey: ["posts"] }),
        ...queryClient.getQueriesData({ queryKey: ["post"] }),
      ];
      // Optimistic toggle everywhere the post is cached
      patchPost(queryClient, postId, (p) => ({
        liked: !p.likedByMe,
        likeCount: Math.max(0, p.likeCount + (p.likedByMe ? -1 : 1)),
      }));
      return { previous };
    },
    // The server's answer is the truth (another tab may have toggled too)
    onSuccess: (r) => patchPost(queryClient, postId, () => r),
    onError: (_err, _vars, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
    },
  });
}
