"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Heart, MessageCircle } from "lucide-react";
import type { Post } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { useAccessToken, useComments } from "@/hooks/use-comments";
import { useLike } from "@/hooks/use-like";
import { apiFetchWithError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { MarkdownText } from "./markdown-text";
import { Media } from "./post-modal";
import { PostExtras } from "./post-extras";
import { usePostActions } from "./use-post-actions";
import { CommentInput, type CommentInputHandle } from "./comments/comment-input";
import { CommentList } from "./comments/comment-list";

/**
 * Full-page post (the SSR landing for /posts/<slug>): same visual language as PostModal, single column.
 * `post` comes from the server without auth, so likedByMe is re-read once the viewer's token is known.
 */
export function PostPageView({ post: initial }: { post: Post }) {
  const token = useAccessToken();
  const { data: fresh } = useQuery({
    // Not under ["posts"]: feed caches there are infinite-query pages and get mapped by like/comment hooks.
    queryKey: ["post", initial.slug, Boolean(token)],
    queryFn: () => apiFetchWithError<Post>(`/posts/${initial.slug}`, token),
    enabled: Boolean(token),
    staleTime: 30 * 1000,
  });
  const [likeOverride, setLikeOverride] = useState<{ liked: boolean; likeCount: number } | null>(null);
  const post: Post = { ...initial, ...fresh, ...(likeOverride && { likedByMe: likeOverride.liked, likeCount: likeOverride.likeCount }) };

  const a = usePostActions(post);
  const like = useLike(post.id);
  const t = useTranslations("comments");
  const locale = useLocale();
  const comments = useComments(post.id);
  const input = useRef<CommentInputHandle>(null);

  const body = a.body;
  const total = comments.data?.pages[0]?.total ?? post.commentsCount ?? 0;
  const date = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(post.createdAt));

  // usePostActions' toggleLike only patches feed caches; this page keeps its own optimistic state.
  const toggleLike = (e: React.MouseEvent) => {
    if (!token) {
      a.toggleLike(e); // → sign-in
      return;
    }
    const prev = { liked: post.likedByMe, likeCount: post.likeCount };
    setLikeOverride({ liked: !prev.liked, likeCount: prev.likeCount + (prev.liked ? -1 : 1) });
    like.mutate(undefined, {
      onSuccess: (r) => setLikeOverride(r),
      onError: () => setLikeOverride(prev),
    });
  };

  const source = (
    <>
      <Avatar
        src={a.sourceAvatar}
        name={a.sourceName}
        className="size-10 shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent-brand)]"
      />
      <b className="block truncate text-sm font-semibold">{a.sourceName}</b>
    </>
  );

  return (
    <article className="mx-auto w-full max-w-[720px] overflow-hidden rounded-[22px] border border-ink/9 bg-surface text-foreground">
      <header className="flex items-center gap-3 px-4 py-3 md:px-6 md:py-4">
        {post.player ? (
          <Link href={`/players/${post.player.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
            {source}
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3">{source}</div>
        )}
        {a.canSubscribe && (
          <button
            type="button"
            onClick={a.toggleSub}
            className={cn(
              "shrink-0 cursor-pointer text-[13px] font-semibold transition-opacity hover:opacity-80",
              a.subscribed ? "text-muted-foreground" : "text-brand",
            )}
          >
            {a.subscribed ? t("subscribed") : a.t("subscribe")}
          </button>
        )}
      </header>

      {post.mediaUrls.length > 0 && (
        <div className="flex aspect-[4/3] max-h-[75vh] w-full items-center justify-center overflow-hidden bg-black">
          <Media urls={post.mediaUrls} alt={a.title || a.sourceName} fill />
        </div>
      )}

      <div className="px-4 pt-5 md:px-6">
        <p className="eyebrow text-muted-foreground">
          {a.category} · <time dateTime={post.createdAt}>{date}</time>
        </p>
        <h1 className="mt-2 font-display text-[24px] leading-tight md:text-[30px]">{a.title || a.sourceName}</h1>
        {body && (
          <MarkdownText className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{body}</MarkdownText>
        )}
        <PostExtras post={post} />
      </div>

      <div className="px-4 pt-5 pb-2 md:px-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleLike}
            aria-label={a.t("like")}
            aria-pressed={post.likedByMe}
            className="cursor-pointer transition-transform active:scale-90"
          >
            <Heart className={cn("size-6", post.likedByMe && "fill-brand text-brand")} />
          </button>
          <button
            type="button"
            onClick={() => input.current?.focus()}
            aria-label={t("comment")}
            className="cursor-pointer"
          >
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
    </article>
  );
}
