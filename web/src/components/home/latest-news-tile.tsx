"use client";

import { useMemo, type MouseEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { PostSummary } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { GlassPill } from "@/components/ui/glass-pill";
import { CardMedia, postHref, usePostView, usePosts, usePrefetchPost } from "@/entities/post";
import { useRememberPostList } from "@/features/open-post";
import { slugGradient } from "@/lib/derive";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** The home news feed's query (same filters as PostsFeed, so it reuses the prefetched first page). */
const NEWS = { category: undefined, favorites: false, from: "news" } as const;

const opensElsewhere = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

type LatestNewsTileProps = {
  /** Shown while the feed has no post (empty, failed). */
  fallback: ReactNode;
  className?: string;
};

/**
 * The home hero when nothing is live: the newest post of the news feed, full-bleed. A real link to /posts/<slug>;
 * a plain click opens it in the modal over the home page, with the news feed as its prev/next list.
 * `fallback` until the feed has a post.
 */
export const LatestNewsTile = ({ fallback, className }: LatestNewsTileProps) => {
  const { data } = usePosts(NEWS);
  const posts = useMemo(() => data?.pages.flat() ?? [], [data]);
  const remember = useRememberPostList("home:latest", posts);
  const post = posts[0];
  if (!post) return fallback;
  return <LatestNewsCard post={post} onOpen={() => remember()} className={className} />;
};

type LatestNewsCardProps = {
  post: PostSummary;
  onOpen: () => void;
  className?: string;
};

const LatestNewsCard = ({ post, onOpen, className }: LatestNewsCardProps) => {
  const t = useTranslations("home");
  const view = usePostView(post);
  const prefetch = usePrefetchPost();
  const title = view.cardTitle || view.cardExcerpt;

  return (
    <Link
      href={postHref(post.slug)}
      scroll={false}
      onClick={(e) => {
        if (!opensElsewhere(e)) onOpen();
      }}
      onPointerEnter={() => prefetch(post.slug)}
      onFocus={() => prefetch(post.slug)}
      className={cn(
        FOCUS_RING,
        "group relative block min-h-[200px] overflow-hidden rounded-tile border border-ink/9 bg-surface-2 text-white transition duration-300 motion-safe:hover:-translate-y-[3px]",
        className,
      )}
    >
      {view.preview ? (
        <CardMedia
          urls={post.mediaUrls}
          poster={post.posterUrl}
          author={{ name: view.sourceName, photoUrl: view.sourceAvatar }}
          alt={title}
          sizes="(min-width: 1024px) 800px, 100vw"
          box={16 / 9}
          eager
          playBadge={false}
          imageClassName="transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="absolute inset-0" style={{ background: slugGradient(post.slug) }} />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_9_16/0.35),transparent_30%,transparent_40%,rgb(10_9_16/0.9))]" />

      <div className="absolute inset-x-3.5 top-3.5 flex items-center gap-1.5 md:inset-x-5 md:top-5">
        <GlassPill className="px-2.5 py-1 text-xs-plus font-semibold">{t("latestNews")}</GlassPill>
        <GlassPill className="px-2.5 py-1 text-xs-plus">{view.category}</GlassPill>
      </div>

      <div className="absolute inset-x-4 bottom-3.5 md:inset-x-6 md:bottom-6">
        <h2 className="mb-2.5 line-clamp-3 text-xl leading-tight md:max-w-[640px] md:text-[34px] md:leading-[1.08]">{title}</h2>
        <div className="flex items-center gap-2 text-xs text-white/80">
          <Avatar src={view.sourceAvatar} name={view.sourceName} className="size-7" />
          <span className="truncate">{view.sourceName}</span>
          {view.time && <span className="shrink-0">· {view.time}</span>}
        </div>
      </div>
    </Link>
  );
};
