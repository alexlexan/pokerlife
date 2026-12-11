"use client";

import type { ReactNode } from "react";
import type { PostSummary } from "@/types/api";
import { SeriesBadge } from "@/entities/post";
import { LikeButton } from "@/features/like-post";
import { cn } from "@/lib/utils";
import { CommentsCount } from "./comments-count";

type CardFooterProps = {
  post: PostSummary;
  className?: string;
  /** Pushed to the right edge after the series badge (e.g. «Читать»). */
  children?: ReactNode;
};

/** Like, comments count and the post's series; the same row under both feed cards. */
export const CardFooter = ({ post, className, children }: CardFooterProps) => (
  <footer className={cn("flex items-center gap-4 text-13 text-muted-foreground", className)}>
    <LikeButton post={post} />
    <CommentsCount post={post} />
    <SeriesBadge festival={post.festival} className="ml-auto" />
    {children}
  </footer>
);
