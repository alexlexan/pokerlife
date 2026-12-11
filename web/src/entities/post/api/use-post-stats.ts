"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { mergeStats, type Counters } from "../model/engagement";
import { postStatsQuery } from "./queries";

type CountablePost = { id: string; likeCount: number; commentsCount?: number; likedByMe?: boolean };

/**
 * Live likes/comments and the viewer's like for a post, read after hydration (the post itself may come from a
 * cached page). Waits for the session so a signed-in viewer asks once, with the token. Until the stats arrive
 * the post's own numbers show (same markup as the server's).
 */
export const usePostStats = (post: CountablePost): Counters => {
  const { data: session, status } = useSession();
  const { data } = useQuery({ ...postStatsQuery(post.id, session?.accessToken), enabled: status !== "loading" });
  return mergeStats(post, data);
};
