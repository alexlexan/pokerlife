"use client";

import { MessageCircle } from "lucide-react";
import { usePostStats } from "@/entities/post";

type CommentsCountProps = {
  post: Parameters<typeof usePostStats>[0];
};

/** Speech bubble with the post's live comments count (card footer). */
export const CommentsCount = ({ post }: CommentsCountProps) => {
  const { commentsCount } = usePostStats(post);
  return (
    <span className="flex items-center gap-1.5">
      <MessageCircle className="size-4" />
      {commentsCount}
    </span>
  );
};
