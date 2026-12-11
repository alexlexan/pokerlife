"use client";

import type { MouseEvent } from "react";
import { usePostStats } from "@/entities/post";
import { useAuthGuard } from "@/shared/api";
import { useLikeMutation } from "../api/use-like-mutation";

type LikeablePost = Parameters<typeof usePostStats>[0];

type LikeState = {
  liked: boolean;
  /** Live (GET /posts/stats) once loaded, else the post's own number; a like patches it everywhere. */
  likeCount: number;
  /** Click handler: a guest goes to sign-in. */
  toggle: (e: MouseEvent) => void;
};

/** The viewer's like of a post and a click handler that flips it. */
export const useLikePost = (post: LikeablePost): LikeState => {
  const guard = useAuthGuard();
  const stats = usePostStats(post);
  const like = useLikeMutation(post.id);

  return {
    liked: stats.likedByMe,
    likeCount: stats.likeCount,
    toggle: guard(() => like.mutate(stats)),
  };
};
