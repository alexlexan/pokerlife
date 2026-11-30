"use client";

import Image from "next/image";
import { Heart, BellPlus, BellOff, MessageCircle } from "lucide-react";
import type { Post } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { isVideoUrl, usePostActions } from "./use-post-actions";

/** Grid card: media on top, glass category, title + 2-line excerpt, likes. */
export function PostCard({ post, onExpand }: { post: Post; onExpand: () => void }) {
  const a = usePostActions(post);

  return (
    <article
      onClick={onExpand}
      className="group cursor-pointer overflow-hidden rounded-[22px] border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_20px_40px_-24px_rgb(0_0_0/0.35)] transition-transform motion-safe:hover:-translate-y-[3px]"
    >
      {a.preview && (
        <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
          {isVideoUrl(a.preview) ? (
            <video src={a.preview} muted playsInline preload="metadata" className="size-full object-cover" />
          ) : (
            <Image
              src={a.preview}
              alt={a.title || a.sourceName}
              fill
              sizes="(min-width: 1024px) 400px, 100vw"
              unoptimized
              className="object-cover"
            />
          )}
          <span className="glass absolute left-3.5 top-3.5 rounded-full px-2.5 py-1 text-[11px] font-semibold">
            {a.category}
          </span>
        </div>
      )}

      <div className="p-5">
        <header className="flex items-center gap-2.5 text-[13px]">
          <Avatar src={a.sourceAvatar} name={a.sourceName} className="size-[30px]" />
          <b className="truncate font-semibold">{a.sourceName}</b>
          <span className="shrink-0 text-xs text-muted-foreground">{a.time}</span>
          {a.canSubscribe && (
            <button
              type="button"
              onClick={a.toggleSub}
              title={a.subscribed ? a.t("unsubscribe") : a.t("subscribe")}
              className="cursor-pointer text-muted-foreground transition-colors hover:text-brand"
            >
              {a.subscribed ? <BellOff className="size-3.5 text-brand" /> : <BellPlus className="size-3.5" />}
            </button>
          )}
          {!a.preview && (
            <span className="ml-auto shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
              {a.category}
            </span>
          )}
        </header>

        {a.title && <h3 className="mt-3 line-clamp-2 text-[19px] leading-tight">{a.title}</h3>}
        {a.excerpt && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{a.excerpt}</p>}

        <footer className="mt-4 flex items-center gap-4 border-t border-ink/8 pt-3.5 text-[13px] text-muted-foreground">
          <button
            type="button"
            onClick={a.toggleLike}
            aria-label={a.t("like")}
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
          <span className="ml-auto font-semibold text-brand">{a.t("read")}</span>
        </footer>
      </div>
    </article>
  );
}
