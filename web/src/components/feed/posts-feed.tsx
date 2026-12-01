"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import { usePosts } from "@/hooks/use-posts";
import { useFeedView } from "@/hooks/use-feed-view";
import { useSubscriptions } from "@/hooks/use-subscription";
import { Chip } from "@/components/ui/chip";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ViewToggle } from "@/components/ui/view-toggle";
import { PostCard } from "./post-card";
import { PostsCarousel } from "./posts-carousel";
import { PostModal } from "./post-modal";

const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;

export function PostsFeed() {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const { data: subscriptions } = useSubscriptions();
  const [view, setView] = useFeedView();
  const [category, setCategory] = useState<string | undefined>();
  const [favorites, setFavorites] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = usePosts({
    category,
    favorites,
  });
  const posts = data?.pages.flat() ?? [];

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
    setSelected(null);
  };

  const step = useCallback(
    (delta: number) =>
      setSelected((cur) => {
        if (cur === null) return null;
        const next = cur + delta;
        if (next < 0 || next >= posts.length) return cur;
        if (hasNextPage && !isFetchingNextPage && next >= posts.length - 5) fetchNextPage();
        return next;
      }),
    [posts.length, hasNextPage, isFetchingNextPage, fetchNextPage],
  );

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
            onExpand={setSelected}
            onNearEnd={() => hasNextPage && !isFetchingNextPage && fetchNextPage()}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post, i) => (
              <PostCard key={post.id} post={post} eager={i === 0} onExpand={() => setSelected(i)} />
            ))}
          </div>
        )
      )}

      {view === "grid" && <div ref={sentinel} className="h-px" />}
      {view === "grid" && isFetchingNextPage && <FeedSkeleton count={3} />}

      {selected !== null && posts[selected] && (
        <PostModal
          post={posts[selected]}
          onClose={() => setSelected(null)}
          onPrev={selected > 0 ? () => step(-1) : undefined}
          onNext={selected < posts.length - 1 ? () => step(1) : undefined}
        />
      )}
    </section>
  );
}

function FeedSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-[22px] border border-ink/9 bg-surface">
          <div className="aspect-[16/10] animate-pulse bg-surface-2" />
          <div className="space-y-2.5 p-5">
            <div className="h-3 w-32 animate-pulse rounded bg-surface-2" />
            <div className="h-5 w-4/5 animate-pulse rounded bg-surface-2" />
            <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
          </div>
        </div>
      ))}
    </div>
  );
}
