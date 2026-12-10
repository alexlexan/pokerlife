"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import { usePosts } from "@/hooks/use-posts";
import { useFeedView } from "@/hooks/use-feed-view";
import { useSubscriptions } from "@/hooks/use-subscription";
import { marketsQuery } from "@/lib/queries";
import type { Market } from "@/types/api";
import { MarketCard } from "@/components/predictions/market-card";
import { Chip } from "@/components/ui/chip";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Tile } from "@/components/ui/tile";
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
  // the open market with the biggest pool, as a card after the 3rd post (unfiltered grid feed only)
  const marketSlot = !category && !favorites && view === "grid";
  const { data: openMarkets } = useQuery({ ...marketsQuery("open"), enabled: marketSlot });
  const featuredMarket = marketSlot
    ? openMarkets?.markets.reduce<Market | undefined>((best, m) => (!best || m.pool > best.pool ? m : best), undefined)
    : undefined;
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  const open = useOpenPost(`feed:${category ?? ""}:${favorites}`, posts, loadMore);

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) fetchNextPage();
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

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
        <FeedSkeleton />
      ) : isError ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("error")}</p>
      ) : posts.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        view === "carousel" ? (
          <PostsCarousel
            posts={posts}
            onExpand={open}
            onNearEnd={loadMore}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post, i) => (
              <Fragment key={post.id}>
                <PostCard post={post} eager={i === 0} onExpand={() => open(i)} />
                {i === 2 && featuredMarket && <MarketCard market={featuredMarket} limit={2} />}
              </Fragment>
            ))}
          </div>
        )
      )}

      {view === "grid" && <div ref={sentinel} className="h-px" />}
      {view === "grid" && isFetchingNextPage && <FeedSkeleton count={3} />}

    </section>
  );
}

function FeedSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
