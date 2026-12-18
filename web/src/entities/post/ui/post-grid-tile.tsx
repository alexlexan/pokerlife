"use client";

import type { MouseEvent } from "react";
import { useLocale } from "next-intl";
import { Copy, Heart, Play } from "lucide-react";
import type { PlayerPost } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { usePrefetchPost } from "../api/use-post-detail";
import { usePostStats } from "../api/use-post-stats";
import { postHref } from "../lib/post-href";
import { isVideoUrl, postCardText } from "../lib/post-text";
import { postMedia } from "../lib/post-media";
import type { CardAuthor } from "./author-cover";
import { CardMedia } from "./card-media";
import { GridTileCover } from "./grid-tile-cover";

type PostGridTileProps = {
  post: PlayerPost;
  author: CardAuthor;
  /** A plain click (the modal opens over the grid): remember the grid for the modal's prev/next. */
  onOpen: () => void;
};

const opensElsewhere = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

/**
 * Square tile of a player's post grid (Instagram-style). Text-only posts get a cover with the title or text.
 * A real link to /posts/<slug> (crawlable, cmd/middle-click opens a tab); a plain click is a soft
 * navigation that the @modal slot intercepts.
 */
export const PostGridTile = ({ post, author, onOpen }: PostGridTileProps) => {
  const locale = useLocale();
  const prefetch = usePrefetchPost();
  const { likeCount } = usePostStats(post);
  const { title, excerpt } = postCardText(post, locale);
  const urls = postMedia(post, locale);
  const media = urls[0];
  const video = media ? isVideoUrl(media) : false;

  return (
    <Link
      href={postHref(post.slug)}
      scroll={false}
      aria-label={title || excerpt}
      onClick={(e) => {
        // New tab / window: the link opens the full page there, the grid list doesn't apply.
        if (!opensElsewhere(e)) onOpen();
      }}
      onPointerEnter={() => prefetch(post.slug)}
      onFocus={() => prefetch(post.slug)}
      className={cn(FOCUS_RING_INSET, "group relative block aspect-square cursor-pointer overflow-hidden bg-surface-2 md:rounded-md")}
    >
      {media ? (
        <CardMedia
          urls={urls}
          poster={post.posterUrl}
          author={author}
          alt={title || excerpt}
          sizes="(min-width: 768px) 320px, 33vw"
          box={1}
          playBadge={false}
          imageClassName="transition-transform duration-300 group-hover:scale-[1.04]"
        />
      ) : (
        <GridTileCover slug={post.slug} title={title} excerpt={excerpt} />
      )}

      {video && <Play className="absolute right-2.5 top-2.5 size-5 fill-white text-white drop-shadow" />}
      {!video && urls.length > 1 && <Copy className="absolute right-2.5 top-2.5 size-5 text-white drop-shadow" />}

      <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-[rgb(10_9_16/0.45)] text-15 font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
        <Heart className="size-[18px] fill-white" />
        {likeCount}
      </span>
    </Link>
  );
};
