"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import { usePosts } from "@/hooks/use-posts";
import { useFeedView } from "@/hooks/use-feed-view";
import { useSubscriptions } from "@/hooks/use-subscription";
import { Chip } from "@/components/ui/chip";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Tile } from "@/components/ui/tile";
import { cn } from "@/lib/utils";
import { ViewToggle } from "@/components/ui/view-toggle";
import { PostCard } from "./post-card";
import { PostsCarousel } from "./posts-carousel";
import { useOpenPost } from "./use-open-post";

const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;

export function PostsFeed() {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const { data: subscriptions } = useSubscriptions();
  const [view, setView] = useFeedView();
  const [category, setCategory] = useState<string | undefined>();
  const [favorites, setFavorites] = useState(false);

  // News only: players' own TG posts live in their strip above (PlayerPostsStrip).
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = usePosts({
    category,
    favorites,
    from: "news",
  });
  const posts = useMemo(() => data?.pages.flat() ?? [], [data]);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  const open = useOpenPost(`feed:${category ?? ""}:${favorites}`, posts, loadMore);

  // The grid shows the feed a chunk at a time (desktop: 3 rows, mobile: 6 cards) and adds a chunk when the
  // bottom comes near; when the loaded posts run out it asks for the next page. The carousel takes all posts.
  const step = useFeedChunk();
  const feedKey = `${category ?? ""}:${favorites}`;
  const [shown, setShown] = useState({ key: feedKey, chunks: 1 });
  const limit = (shown.key === feedKey ? shown.chunks : 1) * step;
  const visible = posts.slice(0, limit);
  const showMore = useCallback(() => {
    if (limit < posts.length) setShown((s) => ({ key: feedKey, chunks: (s.key === feedKey ? s.chunks : 1) + 1 }));
    // the next page arrives before the user reaches the end of what is loaded
    if (limit + step >= posts.length) loadMore();
  }, [limit, step, posts.length, feedKey, loadMore]);

  // Callback ref: the sentinel remounts (grid ⇄ carousel, loading ⇄ list), so the observer follows the node.
  // It is re-created whenever the list grows: a new observer reports at once, so a sentinel that is still on
  // screen after a chunk (tall screen, short cards) keeps loading instead of waiting for a scroll that never comes.
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!sentinel) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && showMore(), { rootMargin: "400px 0px" });
    io.observe(sentinel);
    return () => io.disconnect();
  }, [sentinel, showMore]);

  const pick = (cat?: string, fav = false) => {
    setCategory(cat);
    setFavorites(fav);
  };

  return (
    <section>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3 md:gap-4">
          <h2 className="hidden text-[26px] md:block">{t("title")}</h2>
          <SegmentedTabs
            value={favorites ? "following" : "main"}
            onChange={(tab) => {
              if (tab === "following" && !session) {
                signIn("google");
                return;
              }
              pick(category, tab === "following");
            }}
            items={[
              { value: "main", label: t("main") },
              { value: "following", label: t("following"), count: subscriptions?.length || undefined },
            ]}
          />
          <span className="ml-auto md:order-first md:ml-0 lg:order-none">
            <ViewToggle value={view} onChange={setView} labels={{ grid: t("viewGrid"), carousel: t("viewCarousel") }} />
          </span>
        </div>
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Chip active={!category} onClick={() => pick(undefined, favorites)}>
            {t("all")}
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c} active={category === c} onClick={() => pick(category === c ? undefined : c, favorites)}>
              {t(`categories.${c}` as "categories.EVENTS")}
            </Chip>
          ))}
        </div>
      </div>

      {isLoading ? (
        view === "grid" ? (
          <FeedSkeleton />
        ) : view === "carousel" ? (
          <CarouselSkeleton />
        ) : (
          // before hydration: both, and <html data-feed-view> (set in <head> from the stored view) shows the chosen one
          <>
            <FeedSkeleton className="hidden [html[data-feed-view=grid]_&]:grid" />
            <CarouselSkeleton className="[html[data-feed-view=grid]_&]:hidden" />
          </>
        )
      ) : isError && posts.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("error")}</p>
      ) : posts.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        view === null ? (
          // before hydration the stored view is unknown: the carousel (default), which CSS swaps for a grid
          // skeleton when <html data-feed-view="grid"> — the real grid renders right after hydration
          <>
            <div className="[html[data-feed-view=grid]_&]:hidden">
              <PostsCarousel posts={posts} onExpand={open} onNearEnd={loadMore} />
            </div>
            <FeedSkeleton className="mt-0 hidden [html[data-feed-view=grid]_&]:grid" />
          </>
        ) : view === "carousel" ? (
          <PostsCarousel
            posts={posts}
            onExpand={open}
            onNearEnd={loadMore}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((post, i) => (
              <PostCard key={post.id} post={post} eager={i === 0} onExpand={() => open(i)} />
            ))}
          </div>
        )
      )}

      {view === "grid" && posts.length > 0 && (limit < posts.length || hasNextPage) && (
        <div ref={setSentinel} className="h-px" />
      )}
      {view === "grid" && isFetchingNextPage && limit >= posts.length && <FeedSkeleton count={3} />}

    </section>
  );
}

function FeedSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <Tile key={i}>
          <div className="aspect-[16/10] animate-pulse bg-surface-2" />
          <div className="space-y-2.5 p-5">
            <div className="h-3 w-32 animate-pulse rounded bg-surface-2" />
            <div className="h-5 w-4/5 animate-pulse rounded bg-surface-2" />
            <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
          </div>
        </Tile>
      ))}
    </div>
  );
}

/** The carousel's shape (PostsCarousel): a centred tall card with dimmed neighbours, then the arrows/dots row. */
function CarouselSkeleton({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden>
      <div className="-mx-4 flex justify-center overflow-hidden md:mx-0">
        {[false, true, false].map((active, i) => (
          <div key={i} className="h-[520px] min-w-0 flex-[0_0_85%] px-1.5 md:h-[640px] md:flex-[0_0_540px] md:px-2.5">
            <div className={cn("flex h-full flex-col gap-4 rounded-tile border border-ink/9 bg-surface p-5", !active && "scale-95 opacity-45")}>
              <div className="flex items-center gap-2.5">
                <div className="size-9 animate-pulse rounded-full bg-surface-2" />
                <div className="h-3 w-32 animate-pulse rounded bg-surface-2" />
              </div>
              <div className="h-6 w-4/5 animate-pulse rounded bg-surface-2" />
              <div className="flex-1 animate-pulse rounded-xl bg-surface-2" />
              <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 h-2 md:h-[42px]" />
    </div>
  );
}

const WIDE = "(min-width: 1024px)";

/** Cards per chunk: 3 rows of the 3-column grid (lg+), else 6 cards (3 rows of 2 columns / 6 on a phone). SSR: 9. */
function useFeedChunk(): number {
  const wide = useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
  return wide ? 9 : 6;
}
