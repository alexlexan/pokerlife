"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import type { CommentReactBody, CommentReactResult, CommentReaction } from "@/types/api";
import { useAccessToken } from "@/shared/api";
import { commentsKey, requireToken, type CommentPages } from "../api/use-comments";
import { toggleReaction } from "../lib/reactions";

type CommentEmoji = CommentReaction["emoji"];

/**
 * Toggles my reaction on a comment. Optimistic: the count and «mine» change at once in every comments query of the
 * post; a failure puts the old state back, a success writes the server's reactions for that comment.
 */
export const useReactComment = (postId: string, commentId: string) => {
  const token = useAccessToken();
  const queryClient = useQueryClient();
  const key = commentsKey(postId);

  const setReactions = (update: (reactions: CommentReaction[]) => CommentReaction[]) =>
    queryClient.setQueriesData<CommentPages>(
      { queryKey: key },
      (old) =>
        old && {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            items: page.items.map((c) => (c.id === commentId ? { ...c, reactions: update(c.reactions) } : c)),
          })),
        },
    );

  return useMutation({
    mutationFn: (emoji: CommentEmoji) =>
      apiFetchWithError<CommentReactResult>(`/comments/${commentId}/reactions`, requireToken(token), {
        method: "POST",
        body: JSON.stringify({ emoji } satisfies CommentReactBody),
      }),
    onMutate: async (emoji) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueriesData<CommentPages>({ queryKey: key });
      setReactions((reactions) => toggleReaction(reactions, emoji));
      return { previous };
    },
    onError: (_err, _emoji, context) => {
      for (const [k, data] of context?.previous ?? []) queryClient.setQueryData(k, data);
    },
    onSuccess: ({ reactions }) => setReactions(() => reactions),
  });
};
