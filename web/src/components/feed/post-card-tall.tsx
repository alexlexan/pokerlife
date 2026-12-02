"use client";

import { RemoteImage } from "@/components/ui/remote-image";
import { Heart, BellPlus, BellOff, MessageCircle } from "lucide-react";
import type { PostSummary } from "@/types/api";
import { usePrefetchPost } from "@/hooks/use-post-detail";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { isVideoUrl, usePostActions } from "./use-post-actions";
import { PostLink } from "./post-link";

/** Tall carousel card (the pre-redesign feed, D2 style): long text with fade, media at the bottom. */
export function PostCardTall({
  post,
  active,
  onExpand,
  eager,
}: {
  post: PostSummary;
  active: boolean;
  onExpand: () => void;
  /** First slide — likely LCP: eager, high-priority image. */
  eager?: boolean;
}) {
  const a = usePostActions(post);
  const prefetch = usePrefetchPost();

  return (
    <article
      onClick={onExpand}
      onPointerEnter={() => active && prefetch(post.slug)}
      className={cn(
        "flex h-full cursor-pointer flex-col rounded-tile border border-ink/9 bg-surface px-5 pb-[18px] pt-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_30px_60px_-30px_rgb(0_0_0/0.5)] transition duration-300 md:px-[22px]",
        !active && "scale-95 opacity-45",
      )}
    >
      <header className="flex items-center gap-2.5">
        <Avatar
          src={a.sourceAvatar}
          name={a.sourceName}
          className="size-[38px] shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent-brand)]"
        />
        <div className="min-w-0 leading-tight">
          <b className="block truncate text-sm font-semibold">{a.sourceName}</b>
          <span className="text-xs text-muted-foreground">{a.time}</span>
        </div>
        {a.canSubscribe && (
          <button
            type="button"
            onClick={a.toggleSub}
            title={a.subscribed ? a.t("unsubscribe") : a.t("subscribe")}
            aria-label={a.t("subscribe")}
            aria-pressed={a.subscribed}
            className="cursor-pointer text-muted-foreground transition-colors hover:text-brand"
          >
            {a.subscribed ? <BellOff className="size-4 text-brand" /> : <BellPlus className="size-4" />}
          </button>
        )}
        <span className="ml-auto shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs-plus font-semibold text-muted-foreground">
          {a.category}
        </span>
      </header>

      {a.title && <h3 className="mb-2 mt-4 line-clamp-3 text-[19px] leading-tight md:text-[22px]"><PostLink slug={post.slug}>{a.title}</PostLink></h3>}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <p className="text-15 leading-relaxed text-ink/80">{a.excerpt}</p>
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-surface from-60% to-transparent pt-10 text-13 font-semibold text-brand">
          {a.t("readMore")}
        </span>
      </div>

      {a.preview && (
        <div className="relative mt-3.5 h-[180px] shrink-0 overflow-hidden rounded-[14px] bg-surface-2 md:h-[230px]">
          {isVideoUrl(a.preview) ? (
            <video src={a.preview} poster={a.poster} muted playsInline preload={a.poster ? "none" : "metadata"} className="size-full object-cover" />
          ) : (
            <RemoteImage src={a.preview} alt={a.title || a.sourceName} fill sizes="520px" loading={eager ? "eager" : undefined} fetchPriority={eager ? "high" : undefined} className="object-cover" />
          )}
        </div>
      )}

      <footer className="mt-3.5 flex gap-4 text-13 text-muted-foreground">
        <button
          type="button"
          onClick={a.toggleLike}
          aria-label={a.t("like")}
          aria-pressed={post.likedByMe}
          className="flex cursor-pointer items-center gap-1.5 transition-colors hover:text-brand"
        >
          <Heart className={cn("size-4", post.likedByMe && "fill-brand text-brand")} />
          {post.likeCount > 0 && post.likeCount}
        </button>
        {post.commentsCount != null && (
          <span className="flex items-center gap-1.5">
            <MessageCircle className="size-4" />
            {post.commentsCount}
          </span>
        )}
      </footer>
    </article>
  );
}
