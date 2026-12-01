"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Heart, MessageCircle } from "lucide-react";
import type { Post } from "@/types/api";
import { useAccessToken, useComments } from "@/hooks/use-comments";
import { postDetailQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { usePostActions } from "@/components/feed/use-post-actions";
import { CommentInput, type CommentInputHandle } from "@/components/feed/comments/comment-input";
import { CommentList } from "@/components/feed/comments/comment-list";

/** Subscribe to the post's player or media source (header of the post page). */
export function PostSubscribe({ post }: { post: Post }) {
  const a = usePostActions(post);
  const t = useTranslations("comments");
  if (!a.canSubscribe) return null;
  return (
    <button
      type="button"
      onClick={a.toggleSub}
      className={cn(
        "shrink-0 cursor-pointer text-13 font-semibold transition-opacity hover:opacity-80",
        a.subscribed ? "text-muted-foreground" : "text-brand",
      )}
    >
      {a.subscribed ? t("subscribed") : a.t("subscribe")}
    </button>
  );
}

/**
 * Likes and comments under the post. `post` comes from the server without auth, so likedByMe is
 * re-read once the viewer's token is known; likes patch that cached copy (see useLike).
 */
export function PostEngagement({ post: initial }: { post: Post }) {
  const token = useAccessToken();
  const { data: fresh } = useQuery({ ...postDetailQuery(initial.slug, token), enabled: Boolean(token) });
  const post: Post = fresh ?? initial;

  const a = usePostActions(post);
  const t = useTranslations("comments");
  const comments = useComments(post.id);
  const input = useRef<CommentInputHandle>(null);
  const total = comments.data?.pages[0]?.total ?? post.commentsCount ?? 0;

  return (
    <>
      <div className="px-4 pt-5 pb-2 md:px-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={a.toggleLike}
            aria-label={a.t("like")}
            aria-pressed={post.likedByMe}
            className="cursor-pointer transition-transform active:scale-90"
          >
            <Heart className={cn("size-6", post.likedByMe && "fill-brand text-brand")} />
          </button>
          <button type="button" onClick={() => input.current?.focus()} aria-label={t("comment")} className="cursor-pointer">
            <MessageCircle className="size-6 -scale-x-100" />
          </button>
        </div>
        <p className="num mt-2 text-sm font-semibold">{t("likes", { count: post.likeCount })}</p>
      </div>

      <section className="mt-3 border-t border-ink/9 px-4 py-5 md:px-6">
        <h2 className="eyebrow mb-4 text-muted-foreground">{t("count", { count: total })}</h2>
        <CommentList postId={post.id} query={comments} onReply={(name) => input.current?.prefill(`@${name} `)} />
      </section>
      <div className="border-t border-ink/9">
        <CommentInput ref={input} postId={post.id} />
      </div>
    </>
  );
}
