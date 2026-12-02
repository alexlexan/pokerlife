"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { apiFetchWithError } from "@/lib/api";
import { bumpComments } from "@/lib/engagement";
import type { Comment, CommentDeleted, CommentReported, CommentsPage } from "@/types/api";

const PAGE_SIZE = 30;

/** API bearer token minted by NextAuth (see lib/auth.ts). */
export function useAccessToken(): string | undefined {
  const { data: session } = useSession();
  return (session as (typeof session & { accessToken?: string }) | null)?.accessToken;
}

/** Comments of a post, oldest first, paged by cursor. */
export function useComments(postId: string) {
  const token = useAccessToken();

  return useInfiniteQuery({
    queryKey: ["comments", postId, Boolean(token)],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (pageParam) params.set("cursor", pageParam);
      return apiFetchWithError<CommentsPage>(`/posts/${postId}/comments?${params}`, token);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 30 * 1000,
  });
}

export function useAddComment(postId: string) {
  const token = useAccessToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (text: string) => {
      if (!token) throw new Error("Not authenticated");
      return apiFetchWithError<Comment>(`/posts/${postId}/comments`, token, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
    },
    // The counters move at once (card, modal, page); a rejected comment takes the +1 back.
    onMutate: () => bumpComments(queryClient, postId, 1),
    onError: () => bumpComments(queryClient, postId, -1),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["comments", postId] }),
  });
}

export function useDeleteComment(postId: string) {
  const token = useAccessToken();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => {
      if (!token) throw new Error("Not authenticated");
      return apiFetchWithError<CommentDeleted>(`/comments/${commentId}`, token, { method: "DELETE" });
    },
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey: ["comments", postId] });
      const previous = queryClient.getQueriesData<{ pages: CommentsPage[]; pageParams: unknown[] }>({
        queryKey: ["comments", postId],
      });
      queryClient.setQueriesData<{ pages: CommentsPage[]; pageParams: unknown[] }>(
        { queryKey: ["comments", postId] },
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
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
      bumpComments(queryClient, postId, 1);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["comments", postId] }),
  });
}

export function useReportComment() {
  const token = useAccessToken();

  return useMutation({
    mutationFn: (commentId: string) => {
      if (!token) throw new Error("Not authenticated");
      return apiFetchWithError<CommentReported>(`/comments/${commentId}/report`, token, { method: "POST" });
    },
  });
}
