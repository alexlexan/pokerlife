"use client";

import { useInfiniteQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { apiFetchWithError } from "@/lib/api";
import type { Comment, CommentDeleted, CommentReported, CommentsPage, Post, PostSummary } from "@/types/api";

const PAGE_SIZE = 30;

/** API bearer token minted by NextAuth (see lib/auth.ts). */
export function useAccessToken(): string | undefined {
  const { data: session } = useSession();
  return (session as (typeof session & { accessToken?: string }) | null)?.accessToken;
}

/** Shift `commentsCount` of a post in every cached feed page and full-post cache. */
function bumpCommentsCount(queryClient: QueryClient, postId: string, delta: number) {
  const bump = <T extends { id: string; commentsCount?: number }>(p: T): T =>
    p.id === postId ? { ...p, commentsCount: Math.max(0, (p.commentsCount ?? 0) + delta) } : p;
  queryClient.setQueriesData<{ pages: PostSummary[][]; pageParams: unknown[] }>({ queryKey: ["posts"] }, (old) => {
    if (!old?.pages) return old;
    return { ...old, pages: old.pages.map((page) => (Array.isArray(page) ? page.map(bump) : page)) };
  });
  queryClient.setQueriesData<Post>({ queryKey: ["post"] }, (old) => (old?.id ? bump(old) : old));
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
    onSuccess: () => {
      bumpCommentsCount(queryClient, postId, 1);
      return queryClient.invalidateQueries({ queryKey: ["comments", postId] });
    },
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
      bumpCommentsCount(queryClient, postId, -1);
      return { previous };
    },
    onError: (_err, _id, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data);
      bumpCommentsCount(queryClient, postId, 1);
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
