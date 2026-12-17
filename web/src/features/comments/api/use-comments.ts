"use client";

import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import type { Comment, CommentDeleted, CommentReported, CommentsPage } from "@/types/api";
import { MY_ACHIEVEMENTS_KEY } from "@/entities/achievement";
import { bumpComments } from "@/entities/post";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";

const PAGE_SIZE = 30;

/** Prefix of every comments query of a post (the full key adds whether the viewer is signed in). */
export const commentsKey = (postId: string) => ["comments", postId] as const;

/**
 * The full key: a signed-in viewer's list (with «mine» on reactions) and a guest's are cached apart, so signing in or
 * out never shows the other one's data.
 */
export const commentsQueryKey = (postId: string, signedIn: boolean) => [...commentsKey(postId), signedIn] as const;

export type CommentPages = InfiniteData<CommentsPage, string | undefined>;

export const requireToken = (token: string | undefined): string => {
  if (!token) throw new Error("Not authenticated");
  return token;
};

/** Comments of a post, oldest first, paged by cursor. */
export const useComments = (postId: string) => {
  const token = useAccessToken();

  return useInfiniteQuery({
    queryKey: commentsQueryKey(postId, Boolean(token)),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (pageParam) params.set("cursor", pageParam);
      return apiFetchWithError<CommentsPage>(`/posts/${postId}/comments?${params}`, token);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 30 * 1000,
  });
};

export type CommentsQuery = ReturnType<typeof useComments>;

export const useAddComment = (postId: string) => {
  const token = useAccessToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (text: string) =>
      apiFetchWithError<Comment>(`/posts/${postId}/comments`, requireToken(token), {
        method: "POST",
        body: JSON.stringify({ text }),
      }),
    // The counters move at once (card, modal, page); a rejected comment takes the +1 back.
    onMutate: () => bumpComments(queryClient, postId, 1),
    onError: () => bumpComments(queryClient, postId, -1),
    onSuccess: () => {
      track("comment", { post_id: postId });
      void queryClient.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
      return queryClient.invalidateQueries({ queryKey: commentsKey(postId) });
    },
  });
};

/** Optimistic: the comment disappears and the counters drop at once; a failure puts both back. */
export const useDeleteComment = (postId: string) => {
  const token = useAccessToken();
  const queryClient = useQueryClient();
  const key = commentsKey(postId);

  return useMutation({
    mutationFn: (commentId: string) =>
      apiFetchWithError<CommentDeleted>(`/comments/${commentId}`, requireToken(token), { method: "DELETE" }),
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueriesData<CommentPages>({ queryKey: key });
      queryClient.setQueriesData<CommentPages>(
        { queryKey: key },
        (old) =>
          old && {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              total: Math.max(0, page.total - 1),
              items: page.items.filter((c) => c.id !== commentId),
            })),
          },
      );
      bumpComments(queryClient, postId, -1);
      return { previous };
    },
    onError: (_err, _id, context) => {
      for (const [k, data] of context?.previous ?? []) queryClient.setQueryData(k, data);
      bumpComments(queryClient, postId, 1);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
};

export const useReportComment = () => {
  const token = useAccessToken();

  return useMutation({
    mutationFn: (commentId: string) =>
      apiFetchWithError<CommentReported>(`/comments/${commentId}/report`, requireToken(token), { method: "POST" }),
  });
};
