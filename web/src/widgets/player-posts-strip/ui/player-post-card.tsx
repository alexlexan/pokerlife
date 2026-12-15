"use client";

import { useTranslations } from "next-intl";
import { Heart, MessageCircle } from "lucide-react";
import type { PostSummary } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { Tile } from "@/components/ui/tile";
import { CardMedia, PlatformIcon, usePostStats, usePostView, usePrefetchPost } from "@/entities/post";
import { useLikePost } from "@/features/like-post";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useClipped } from "../model/use-clipped";

type PlayerPostCardProps = {
  post: PostSummary;
  onOpen: () => void;
};

/** A player's post in the strip: author with the platform mark, text cut with «читать дальше», a thumbnail, likes. */
export const PlayerPostCard = ({ post, onOpen }: PlayerPostCardProps) => {
  const t = useTranslations("feed");
  const view = usePostView(post);
  const like = useLikePost(post);
  const { commentsCount } = usePostStats(post);
  const prefetch = usePrefetchPost();
  const text = [view.cardTitle, view.cardExcerpt].filter(Boolean).join(". ");
  const { ref: clipRef, clipped } = useClipped(text);

  return (
    <Tile
      as="article"
      onClick={onOpen}
      onPointerEnter={() => prefetch(post.slug)}
      className="group flex h-full cursor-pointer snap-start flex-col gap-3 px-[18px] pt-4 pb-3.5 transition-colors hover:border-brand/40"
    >
      <header className="flex items-center gap-2.5">
        <Avatar
          src={view.sourceAvatar}
          name={view.sourceName}
          className="size-10 shadow-[0_0_0_2px_var(--background),0_0_0_3px_var(--accent-brand)]"
        />
        <div className="min-w-0">
          <b className="flex items-center gap-1.5 text-sm font-semibold">
            <span className="truncate">{view.sourceName}</span>
            <PlatformIcon post={post} className="size-3.5 shrink-0" />
          </b>
          <span className="block truncate text-xs text-muted-foreground">{view.time}</span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <p ref={clipRef} className="line-clamp-4 text-sm leading-[21px] text-foreground/90">
            {text}
          </p>
          {clipped && (
            <button
              type="button"
              className={cn(FOCUS_RING, "mt-1.5 self-start rounded-sm text-13 font-bold text-brand")}
              onClick={(e) => {
                e.stopPropagation();
                onOpen();
              }}
            >
              {t("readMore")}
            </button>
          )}
        </div>
        {view.preview && (
          <div className="relative size-[84px] shrink-0 overflow-hidden rounded-xl bg-surface-2">
            <CardMedia
              urls={post.mediaUrls}
              poster={post.posterUrl}
              author={{ name: view.sourceName, photoUrl: view.sourceAvatar }}
              alt={view.sourceName}
              sizes="84px"
              box={1}
              playBadge={false}
            />
          </div>
        )}
      </div>

      <footer className="flex shrink-0 items-center gap-4 text-xs text-muted-foreground">
        <button
          type="button"
          onClick={like.toggle}
          aria-label={t("like")}
          aria-pressed={like.liked}
          className="flex cursor-pointer items-center gap-1.5 transition-colors hover:text-brand"
        >
          <Heart className={cn("size-[15px]", like.liked && "fill-brand text-brand")} />
          {like.likeCount > 0 && like.likeCount}
        </button>
        <span className="flex items-center gap-1.5">
          <MessageCircle className="size-[15px]" />
          {commentsCount}
        </span>
      </footer>
    </Tile>
  );
};
