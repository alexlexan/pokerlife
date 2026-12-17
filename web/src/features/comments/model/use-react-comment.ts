"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import type { CommentReactBody, CommentReactResult } from "@/types/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import { commentsKey, requireToken } from "../api/use-comments";
import { putReaction, restoreReactions, writeReactions } from "./reaction-cache";

/**
 * Sets my reaction on a comment on or off (the wanted state, so a retry or a second tab can't flip it back).
 * Optimistic in the signed-in comments list; a failure restores this comment's reactions and refetches the list,
 * a success writes the server's reactions for that comment.
 */
export const useReactComment = (postId: string, commentId: string) => {
  const token = useAccessToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CommentReactBody) =>
      apiFetchWithError<CommentReactResult>(`/comments/${commentId}/reactions`, requireToken(token), {
        method: "POST",
        body: JSON.stringify(body satisfies CommentReactBody),
      }),
    onMutate: async ({ emoji, on }) => {
      await queryClient.cancelQueries({ queryKey: commentsKey(postId) });
      return { previous: putReaction(queryClient, postId, commentId, emoji, on) };
    },
    onError: (_err, _body, context) => {
      restoreReactions(queryClient, postId, commentId, context?.previous);
      void queryClient.invalidateQueries({ queryKey: commentsKey(postId) });
    },
    onSuccess: ({ reactions }, { on }) => {
      writeReactions(queryClient, postId, commentId, reactions);
      track("comment_reaction", { post_id: postId, on });
    },
  });
};
