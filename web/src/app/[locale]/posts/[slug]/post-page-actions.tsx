"use client";

import { useTranslations } from "next-intl";
import type { Post } from "@/types/api";
import { usePostStats } from "@/entities/post";
import { CommentButton, CommentInput, CommentList, useCommentComposer, useComments } from "@/features/comments";
import { LikeButton, LikesCount } from "@/features/like-post";

type PostEngagementProps = {
  post: Post;
};

/**
 * Likes and comments under the post. `post` comes from the cached server page (ISR), so the counters and the
 * viewer's like are read live after hydration (usePostStats).
 */
export const PostEngagement = ({ post }: PostEngagementProps) => {
  const t = useTranslations("comments");
  const { commentsCount } = usePostStats(post);
  const comments = useComments(post.id);
  const { inputRef, focus, reply } = useCommentComposer();
  const total = comments.data?.pages[0]?.total ?? commentsCount;

  return (
    <>
      <div className="px-4 pt-5 pb-2 md:px-6">
        <div className="flex items-center gap-4">
          <LikeButton post={post} size="lg" />
          <CommentButton onClick={focus} />
        </div>
        <LikesCount post={post} />
      </div>

      <section className="mt-3 border-t border-ink/9 px-4 py-5 md:px-6">
        <h2 className="eyebrow mb-4 text-muted-foreground">{t("count", { count: total })}</h2>
        <CommentList postId={post.id} query={comments} onReply={reply} />
      </section>
      <div className="border-t border-ink/9">
        <CommentInput ref={inputRef} postId={post.id} />
      </div>
    </>
  );
};
