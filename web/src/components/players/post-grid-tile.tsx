"use client";

import Image from "next/image";
import { useLocale } from "next-intl";
import { Copy, Heart, Play } from "lucide-react";
import type { PlayerPost } from "@/types/api";
import { postHeadline, slugGradient } from "@/lib/derive";
import { isVideoUrl } from "@/components/feed/use-post-actions";
import { usePrefetchPost } from "@/hooks/use-post-detail";
import { FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Square tile of a player's post grid (Instagram-style). Text-only posts get a gradient tile with the title. */
export function PostGridTile({ post, onClick }: { post: PlayerPost; onClick: () => void }) {
  const media = post.mediaUrls[0];
  const locale = useLocale();
  const { title } = postHeadline(post, locale);
  const video = media ? isVideoUrl(media) : false;
  const poster = post.mediaUrls.find((u) => !isVideoUrl(u));
  const prefetch = usePrefetchPost();

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerEnter={() => prefetch(post.slug)}
      onFocus={() => prefetch(post.slug)}
      className={cn(FOCUS_RING_INSET, "group relative block aspect-square cursor-pointer overflow-hidden bg-surface-2 md:rounded-md")}
    >
      {media ? (
        video ? (
          <video src={media} poster={poster} muted playsInline preload={poster ? "none" : "metadata"} className="size-full object-cover" />
        ) : (
          <Image
            src={media}
            alt={title}
            fill
            sizes="(min-width: 768px) 320px, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        )
      ) : (
        <span
          className="absolute inset-0 flex items-end p-3 text-left font-display text-xs font-bold leading-tight tracking-[-0.02em] text-white md:p-4 md:text-base"
          style={{ background: slugGradient(post.slug) }}
        >
          <span className="line-clamp-4">{title}</span>
        </span>
      )}

      {video && <Play className="absolute right-2.5 top-2.5 size-5 fill-white text-white drop-shadow" />}
      {!video && post.mediaUrls.length > 1 && <Copy className="absolute right-2.5 top-2.5 size-5 text-white drop-shadow" />}

      <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-[rgb(10_9_16/0.45)] text-15 font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
        <Heart className="size-[18px] fill-white" />
        {post.likeCount}
      </span>
    </button>
  );
}
