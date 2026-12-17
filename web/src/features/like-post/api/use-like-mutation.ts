"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authApiFetch } from "@/lib/api";
import type { LikeToggle } from "@/types/api";
import { nextLike, restore, setLikeState, snapshotEngagement, type Counters } from "@/entities/post";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";

type Seen = Pick<Counters, "likedByMe" | "likeCount">;
type Context = { previous: ReturnType<typeof snapshotEngagement> };

/**
 * Toggle a like. `mutate(current)` takes what the viewer sees (usePostStats), so the optimistic state is the
 * same absolute one in the card, the modal and the post page; the server's answer replaces it, a failure rolls back.
 */
export const useLikeMutation = (postId: string) => {
  const token = useAccessToken();
  const queryClient = useQueryClient();

  return useMutation<LikeToggle, Error, Seen, Context>({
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
    onSuccess: (r) => {
      setLikeState(queryClient, postId, r);
      track("like_post", { post_id: postId, liked: r.liked });
    },
    onError: (_err, _vars, context) => restore(queryClient, context?.previous),
  });
};
