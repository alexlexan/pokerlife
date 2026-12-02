"use client";

import { RemoteImage } from "@/components/ui/remote-image";
import { useLocale } from "next-intl";
import { Copy, Heart, Play } from "lucide-react";
import type { PlayerPost } from "@/types/api";
import { postHeadline, slugGradient } from "@/lib/derive";
import { isVideoUrl } from "@/components/feed/use-post-actions";
import { usePrefetchPost } from "@/hooks/use-post-detail";
import { usePostStats } from "@/hooks/use-post-stats";
import { Link } from "@/i18n/navigation";
import { postHref } from "@/components/feed/use-open-post";
import { FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * Square tile of a player's post grid (Instagram-style). Text-only posts get a gradient tile with the title.
 * A real link to /posts/<slug> (crawlable, cmd/middle-click opens a tab); a plain click is a soft
 * navigation that the @modal slot intercepts, `onOpen` remembers the grid for the modal's prev/next.
 */
export function PostGridTile({ post, onOpen }: { post: PlayerPost; onOpen: () => void }) {
  const media = post.mediaUrls[0];
  const locale = useLocale();
  const { title, excerpt } = postHeadline(post, locale);
  const video = media ? isVideoUrl(media) : false;
  const poster = post.mediaUrls.find((u) => !isVideoUrl(u));
  const prefetch = usePrefetchPost();
  const { likeCount } = usePostStats(post);

  return (
    <Link
      href={postHref(post.slug)}
      scroll={false}
      aria-label={title || excerpt}
      onClick={(e) => {
        // New tab / window: the link opens the full page there, the grid list doesn't apply.
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        onOpen();
      }}
      onPointerEnter={() => prefetch(post.slug)}
      onFocus={() => prefetch(post.slug)}
      className={cn(FOCUS_RING_INSET, "group relative block aspect-square cursor-pointer overflow-hidden bg-surface-2 md:rounded-md")}
    >
      {media ? (
        video ? (
          <video src={media} poster={poster} muted playsInline preload={poster ? "none" : "metadata"} className="size-full object-cover" />
        ) : (
          <RemoteImage
            src={media}
            alt={title || excerpt}
            fill
            sizes="(min-width: 768px) 320px, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        )
      ) : title ? (
        <span
          className="absolute inset-0 flex items-end p-3 text-left font-display text-xs font-bold leading-tight tracking-[-0.02em] text-white md:p-4 md:text-base"
          style={{ background: slugGradient(post.slug) }}
        >
          <span className="line-clamp-4">{title}</span>
        </span>
      ) : (
        // no headline (a TG caption): the text itself in body type, not a heading on a gradient
        <span className="absolute inset-0 flex items-start border border-ink/9 bg-surface p-3 text-left text-[11px] leading-snug text-foreground md:rounded-md md:p-4 md:text-sm md:leading-relaxed">
          <span className="line-clamp-6 md:line-clamp-7">{excerpt}</span>
        </span>
      )}

      {video && <Play className="absolute right-2.5 top-2.5 size-5 fill-white text-white drop-shadow" />}
      {!video && post.mediaUrls.length > 1 && <Copy className="absolute right-2.5 top-2.5 size-5 text-white drop-shadow" />}

      <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-[rgb(10_9_16/0.45)] text-15 font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
        <Heart className="size-[18px] fill-white" />
        {likeCount}
      </span>
    </Link>
  );
}
