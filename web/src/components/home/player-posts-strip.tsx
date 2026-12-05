"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import { ChevronLeft, ChevronRight, Heart, MessageCircle, Send } from "lucide-react";
import type { PostSummary } from "@/types/api";
import { usePosts } from "@/hooks/use-posts";
import { usePrefetchPost } from "@/hooks/use-post-detail";
import { Avatar } from "@/components/ui/avatar";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Tile } from "@/components/ui/tile";
import { CardMedia } from "@/components/feed/card-media";
import { usePostActions } from "@/components/feed/use-post-actions";
import { useOpenPost } from "@/components/feed/use-open-post";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Load the next page when the strip is scrolled this close to its end. */
const NEAR_END_PX = 600;

/**
 * «Игроки пишут»: players' own TG posts, kept apart from the news feed — a horizontal strip above it.
 * Cards have one height; a long post is cut with «читать дальше», and any card opens the post modal
 * (prev/next walk this strip's list).
 */
export function PlayerPostsStrip({ className }: { className?: string }) {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const [mine, setMine] = useState(false);
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = usePosts({
    from: "players",
    favorites: mine,
  });
  const posts = useMemo(() => data?.pages.flat() ?? [], [data]);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  const open = useOpenPost(`players:${mine}`, posts, loadMore);

  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const left = el.scrollWidth - el.clientWidth - el.scrollLeft;
    setEdges({ start: el.scrollLeft < 8, end: left < 8 });
    if (left < NEAR_END_PX) loadMore();
  }, [loadMore]);
  // the arrows' state before any scroll (and after a resize or a new page): the cards may all fit
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    onScroll();
    const ro = new ResizeObserver(onScroll);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onScroll, posts.length]);
  const page = (dir: 1 | -1) => {
    const el = scroller.current;
    el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  // Nothing from players at all — no empty band on the home page (the "following" tab keeps it, with a note).
  if (!mine && !isLoading && (isError || posts.length === 0)) return null;

  return (
    <section
      aria-labelledby="players-strip-title"
      className={cn(
        "border-y border-brand/25 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent-brand)_9%,var(--surface)),var(--background))] py-5 md:py-6",
        className,
      )}
    >
      <div className={cn(PAGE, "mb-4 flex items-center justify-between gap-3")}>
        {/* the title never gets cut: on a narrow phone the tabs give way (they scroll) */}
        <h2 id="players-strip-title" className="shrink-0 whitespace-nowrap text-[17px] md:text-xl">
          {t("playersTitle")}
        </h2>
        <div className="flex min-w-0 items-center gap-2">
          <SegmentedTabs
            className="min-w-0 rounded-full border border-line bg-surface p-0.5"
            value={mine ? "mine" : "all"}
            onChange={(v) => {
              if (v === "mine" && !session) {
                signIn("google");
                return;
              }
              setMine(v === "mine");
              scroller.current?.scrollTo({ left: 0 });
            }}
            items={[
              { value: "all", label: t("all") },
              { value: "mine", label: t("playersMine") },
            ]}
          />
          <StripArrow label={t("prev")} disabled={edges.start} onClick={() => page(-1)}>
            <ChevronLeft className="size-[18px]" />
          </StripArrow>
          <StripArrow label={t("next")} disabled={edges.end && !hasNextPage} onClick={() => page(1)}>
            <ChevronRight className="size-[18px]" />
          </StripArrow>
        </div>
      </div>

      {isLoading ? (
        <Row>
          {Array.from({ length: 4 }).map((_, i) => (
            <Tile key={i} className="h-full animate-pulse bg-surface-2" />
          ))}
        </Row>
      ) : posts.length === 0 ? (
        <p className={cn(PAGE, "py-10 text-center text-sm text-muted-foreground")}>
          {isError ? t("error") : t("playersEmptyMine")}
        </p>
      ) : (
        <Row ref={scroller} onScroll={onScroll}>
          {posts.map((post, i) => (
            <PlayerPostCard key={post.id} post={post} onOpen={() => open(i)} />
          ))}
          {isFetchingNextPage && <Tile className="h-full animate-pulse bg-surface-2" />}
        </Row>
      )}
    </section>
  );
}

function Row({
  ref,
  onScroll,
  children,
}: {
  ref?: React.Ref<HTMLDivElement>;
  onScroll?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      ref={ref}
      onScroll={onScroll}
      // scrolls edge to edge; the first and last cards line up with the page content (PAGE: max 1280, padding 16/56)
      className="no-scrollbar grid snap-x snap-mandatory auto-cols-[min(296px,82vw)] grid-flow-col grid-rows-[236px] gap-3 overflow-x-auto [--edge:16px] px-(--edge) scroll-px-(--edge) md:auto-cols-[340px] md:gap-4 md:[--edge:max(56px,calc((100%-1280px)/2+56px))]"
    >
      {children}
    </div>
  );
}

function PlayerPostCard({ post, onOpen }: { post: PostSummary; onOpen: () => void }) {
  const a = usePostActions(post);
  const prefetch = usePrefetchPost();
  const text = [a.title, a.excerpt].filter(Boolean).join(". ");
  const media = Boolean(a.preview);
  const [clipRef, clipped] = useClipped(text);

  return (
    <Tile
      as="article"
      onClick={onOpen}
      onPointerEnter={() => prefetch(post.slug)}
      className="group flex h-full cursor-pointer snap-start flex-col gap-3 px-[18px] pt-4 pb-3.5 transition-colors hover:border-brand/40"
    >
      <header className="flex items-center gap-2.5">
        <Avatar
          src={a.sourceAvatar}
          name={a.sourceName}
          className="size-10 shadow-[0_0_0_2px_var(--background),0_0_0_3px_var(--accent-brand)]"
        />
        <div className="min-w-0">
          <b className="flex items-center gap-1.5 text-sm font-semibold">
            <span className="truncate">{a.sourceName}</span>
            <Send className="size-3.5 shrink-0 text-[#2AABEE]" aria-hidden />
          </b>
          <span className="block truncate text-xs text-muted-foreground">{a.time}</span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <p
            ref={clipRef}
            className="line-clamp-4 text-sm leading-[21px] text-foreground/90"
          >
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
              {a.t("readMore")}
            </button>
          )}
        </div>
        {media && (
          <div className="relative size-[84px] shrink-0 overflow-hidden rounded-xl bg-surface-2">
            <CardMedia
              urls={post.mediaUrls}
              poster={post.posterUrl}
              author={{ name: a.sourceName, photoUrl: a.sourceAvatar }}
              alt=""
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
          onClick={a.toggleLike}
          aria-label={a.t("like")}
          aria-pressed={a.liked}
          className="flex cursor-pointer items-center gap-1.5 transition-colors hover:text-brand"
        >
          <Heart className={cn("size-[15px]", a.liked && "fill-brand text-brand")} />
          {a.likeCount > 0 && a.likeCount}
        </button>
        <span className="flex items-center gap-1.5">
          <MessageCircle className="size-[15px]" />
          {a.commentsCount}
        </span>
      </footer>
    </Tile>
  );
}

/** Whether a line-clamped block actually cuts its text (re-checked on resize). */
function useClipped(text: string) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [value, setValue] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setValue(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);
  return [ref, value] as const;
}

function StripArrow({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        FOCUS_RING,
        "hidden size-[34px] cursor-pointer place-items-center rounded-full border border-line bg-surface transition-opacity hover:bg-surface-2 disabled:cursor-default disabled:opacity-30 md:grid",
      )}
    >
      {children}
    </button>
  );
}
