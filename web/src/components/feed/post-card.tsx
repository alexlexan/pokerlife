"use client";

import { RemoteImage } from "@/components/ui/remote-image";
import { Heart, BellPlus, BellOff, MessageCircle } from "lucide-react";
import type { PostSummary } from "@/types/api";
import { usePrefetchPost } from "@/hooks/use-post-detail";
import { Avatar } from "@/components/ui/avatar";
import { FitLines } from "@/components/ui/fit-lines";
import { Tile } from "@/components/ui/tile";
import { cn } from "@/lib/utils";
import { isVideoUrl, usePostActions } from "./use-post-actions";
import { PostLink } from "./post-link";

/**
 * Grid card: media on top, glass category, title + excerpt, likes.
 * Cards in a row share the tallest card's height; the text fills it and is cut on a whole line.
 */
/** `eager`: first card in the feed — likely LCP, so fetch its image eagerly at high priority. */
export function PostCard({ post, onExpand, eager }: { post: PostSummary; onExpand: () => void; eager?: boolean }) {
  const a = usePostActions(post);
  const prefetch = usePrefetchPost();
  const media = Boolean(a.preview);

  return (
    <Tile
      as="article"
      onClick={onExpand}
      onPointerEnter={() => prefetch(post.slug)}
      onFocus={() => prefetch(post.slug)}
      className="group flex h-full cursor-pointer flex-col shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_20px_40px_-24px_rgb(0_0_0/0.35)] transition-transform motion-safe:hover:-translate-y-[3px]"
    >
      {a.preview && (
        <div className="relative aspect-[16/10] shrink-0 overflow-hidden bg-surface-2">
          {isVideoUrl(a.preview) ? (
            <video src={a.preview} poster={a.poster} muted playsInline preload={a.poster ? "none" : "metadata"} className="size-full object-cover" />
          ) : (
            <RemoteImage
              src={a.preview}
              alt={a.title || a.sourceName}
              fill
              sizes="(min-width: 1024px) 400px, 100vw"
              loading={eager ? "eager" : undefined}
              fetchPriority={eager ? "high" : undefined}
              className="object-cover"
            />
          )}
          <span className="glass absolute left-3.5 top-3.5 rounded-full px-2.5 py-1 text-xs-plus font-semibold">
            {a.category}
          </span>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col p-5">
        <header className="flex items-center gap-2.5 text-13">
          <Avatar src={a.sourceAvatar} name={a.sourceName} className="size-[30px]" />
          <b className="truncate font-semibold">{a.sourceName}</b>
          <span className="shrink-0 text-xs text-muted-foreground">{a.time}</span>
          {a.canSubscribe && (
            <button
              type="button"
              onClick={a.toggleSub}
              title={a.subscribed ? a.t("unsubscribe") : a.t("subscribe")}
              aria-label={a.t("subscribe")}
              aria-pressed={a.subscribed}
              className="cursor-pointer text-muted-foreground transition-colors hover:text-brand"
            >
              {a.subscribed ? <BellOff className="size-3.5 text-brand" /> : <BellPlus className="size-3.5" />}
            </button>
          )}
          {!a.preview && (
            <span className="ml-auto shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs-plus font-semibold text-muted-foreground">
              {a.category}
            </span>
          )}
        </header>

        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          {!a.title && a.excerpt && (
            // no headline (a TG caption): the text itself in body type — a few lines under media, a text card without
            <div className="flex min-h-0 flex-1 flex-col">
              <FitLines
                base={media ? 3 : 6}
                className={cn("leading-relaxed text-foreground", media ? "text-15" : "text-base md:text-[17px]")}
              >
                {a.excerpt}
              </FitLines>
            </div>
          )}
          {a.title &&
            (a.excerpt ? (
              <h3 className={cn("shrink-0 text-[19px] leading-tight", media ? "line-clamp-2" : "line-clamp-3")}>
                <PostLink slug={post.slug}>{a.title}</PostLink>
              </h3>
            ) : (
              <FitLines as="h3" base={media ? 2 : 4} className="text-[19px] leading-tight">
                {a.title}
              </FitLines>
            ))}
          {a.title && a.excerpt && (
            <div className="mt-2 flex min-h-0 flex-1 flex-col">
              <FitLines base={media ? 2 : 5} className="text-sm leading-relaxed text-muted-foreground">
                {a.excerpt}
              </FitLines>
            </div>
          )}
        </div>

        <footer className="mt-4 flex shrink-0 items-center gap-4 border-t border-ink/8 pt-3.5 text-13 text-muted-foreground">
          <button
            type="button"
            onClick={a.toggleLike}
            aria-label={a.t("like")}
            aria-pressed={a.liked}
            className="flex cursor-pointer items-center gap-1.5 transition-colors hover:text-brand"
          >
            <Heart className={cn("size-4", a.liked && "fill-brand text-brand")} />
            {a.likeCount > 0 && a.likeCount}
          </button>
          <span className="flex items-center gap-1.5">
            <MessageCircle className="size-4" />
            {a.commentsCount}
          </span>
          <span className="ml-auto font-semibold text-brand">
            <PostLink slug={post.slug}>{a.t("read")}</PostLink>
          </span>
        </footer>
      </div>
    </Tile>
  );
}
