"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { authApiFetch } from "@/lib/api";
import { nextLike, restore, setLikeState, snapshotEngagement, type Counters } from "@/lib/engagement";
import type { LikeToggle } from "@/types/api";

/**
 * Toggle a like. `mutate(current)` takes what the viewer sees (usePostStats), so the optimistic state is the
 * same absolute one in the card, the modal and the post page; the server's answer replaces it, a failure rolls back.
 */
export function useLike(postId: string) {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const queryClient = useQueryClient();

  return useMutation<LikeToggle, Error, Pick<Counters, "likedByMe" | "likeCount">, { previous: ReturnType<typeof snapshotEngagement> }>({
    mutationFn: () => {
      if (!token) throw new Error("Not authenticated");
      return authApiFetch<LikeToggle>(`/posts/${postId}/like`, token, { method: "POST" });
    },
    onMutate: async (current) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["post-stats", postId] }),
        queryClient.cancelQueries({ queryKey: ["posts"] }),
        queryClient.cancelQueries({ queryKey: ["post"] }),
      ]);
      const previous = snapshotEngagement(queryClient);
      setLikeState(queryClient, postId, nextLike(current));
      return { previous };
    },
    // The server's answer is the truth (another tab may have toggled too)
    onSuccess: (r) => setLikeState(queryClient, postId, r),
    onError: (_err, _vars, context) => restore(queryClient, context?.previous),
  });
}
