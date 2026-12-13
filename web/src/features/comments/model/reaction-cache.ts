import type { QueryClient } from "@tanstack/react-query";
import type { CommentReaction } from "@/types/api";
import { commentsQueryKey, type CommentPages } from "../api/use-comments";
import { setReaction } from "../lib/reactions";

type CommentEmoji = CommentReaction["emoji"];

// Only the signed-in query is written: «mine» means nothing to the guest list (a ❤️ needs an account), and a guest
// list cached before signing in must keep the server's counts.
const signedInKey = (postId: string) => commentsQueryKey(postId, true);

const reactionsIn = (data: CommentPages | undefined, commentId: string) =>
  data?.pages.flatMap((page) => page.items).find((c) => c.id === commentId)?.reactions;

const updateReactions = (
  queryClient: QueryClient,
  postId: string,
  commentId: string,
  update: (reactions: CommentReaction[]) => CommentReaction[],
) =>
  queryClient.setQueryData<CommentPages>(
    signedInKey(postId),
    (old) =>
      old && {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          items: page.items.map((c) => (c.id === commentId ? { ...c, reactions: update(c.reactions) } : c)),
        })),
      },
  );

/** Optimistic: my reaction set on/off in the cached list. Returns this comment's reactions before (for a rollback). */
export const putReaction = (
  queryClient: QueryClient,
  postId: string,
  commentId: string,
  emoji: CommentEmoji,
  on: boolean,
): CommentReaction[] | undefined => {
  const previous = reactionsIn(queryClient.getQueryData<CommentPages>(signedInKey(postId)), commentId);
  updateReactions(queryClient, postId, commentId, (reactions) => setReaction(reactions, emoji, on));
  return previous;
};

/** The server's reactions of one comment. */
export const writeReactions = (queryClient: QueryClient, postId: string, commentId: string, reactions: CommentReaction[]) =>
  updateReactions(queryClient, postId, commentId, () => reactions);

/** Rollback of one comment only: other comments' changes made meanwhile stay. Nothing saved → nothing written. */
export const restoreReactions = (
  queryClient: QueryClient,
  postId: string,
  commentId: string,
  previous: CommentReaction[] | undefined,
) => {
  if (previous) writeReactions(queryClient, postId, commentId, previous);
};
