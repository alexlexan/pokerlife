"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { mergeStats, type Counters } from "@/lib/engagement";
import { postStatsQuery } from "@/lib/queries";

/**
 * Live likes/comments and the viewer's like for a post, read after hydration (the post itself may come from a
 * cached page). Waits for the session so a signed-in viewer asks once, with the token. Until the stats arrive
 * the post's own numbers show (same markup as the server's).
 */
export function usePostStats(post: { id: string; likeCount: number; commentsCount?: number; likedByMe?: boolean }): Counters {
  const { data: session, status } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const { data } = useQuery({ ...postStatsQuery(post.id, token), enabled: status !== "loading" });
  return mergeStats(post, data);
}
