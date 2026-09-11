"use client";

import { useState, useCallback, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { usePosts } from "@/hooks/use-posts";
import { PostCard } from "./post-card";
import { PostModal } from "./post-modal";
import type { Post } from "@/types/api";

const MAX_DOTS = 7;

function getDotIndices(total: number, current: number): number[] {
  if (total <= MAX_DOTS) return Array.from({ length: total }, (_, i) => i);
  const half = Math.floor(MAX_DOTS / 2);
  let start = current - half;
  let end = current + half;
  if (start < 0) {
    end -= start;
    start = 0;
  }
  if (end >= total) {
    start -= end - total + 1;
    end = total - 1;
  }
  start = Math.max(0, start);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

const CATEGORIES = [
  "EVENTS",
  "EDUCATION",
  "HIGHLIGHTS",
  "OFFLINE",
  "LIFE",
  "ANALYSIS",
] as const;

export function PostsFeed() {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [favorites, setFavorites] = useState(false);
  const [playerId, setPlayerId] = useState<string | undefined>(undefined);
  const [selectedPostIndex, setSelectedPostIndex] = useState<number | null>(
    null,
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "center",
    containScroll: false,
    loop: false,
  });

  const {
    data,
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = usePosts({ category, playerId, favorites });
  const posts = data?.pages.flat() ?? [];

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    const idx = emblaApi.selectedScrollSnap();
    setSelectedIndex(idx);
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());

    // Prefetch next page when 5 posts from the end
    if (hasNextPage && !isFetchingNextPage && idx >= posts.length - 5) {
      fetchNextPage();
    }
  }, [emblaApi, hasNextPage, isFetchingNextPage, posts.length, fetchNextPage]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const goToModalPost = useCallback(
    (direction: "prev" | "next") => {
      setSelectedPostIndex((cur) => {
        if (cur === null) return null;
        const next = direction === "prev" ? cur - 1 : cur + 1;
        if (next < 0 || next >= posts.length) return cur;

        // Prefetch next page when 5 posts from the end
        if (hasNextPage && !isFetchingNextPage && next >= posts.length - 5) {
          fetchNextPage();
        }

        return next;
      });
    },
    [posts.length, hasNextPage, isFetchingNextPage, fetchNextPage],
  );

  return (
    <section className="py-10">
      {/* Section header */}
      <div className="container mx-auto px-4 mb-5 flex items-center gap-2">
        <div className="h-5 w-0.5 shrink-0 rounded-sm bg-primary" />
        <span className="text-[11px] font-semibold uppercase tracking-[2px] text-primary">
          {t("title")}
        </span>
      </div>

      {/* Category tabs */}
      <div className="container mx-auto px-4 mb-5">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setCategory(undefined);
              setFavorites(false);
              setSelectedPostIndex(null);
            }}
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              !favorites && category === undefined
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("all")}
          </button>
          {session && (
            <button
              onClick={() => {
                setFavorites(!favorites);
                setCategory(undefined);
                setSelectedPostIndex(null);
              }}
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                favorites
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Star className="h-3 w-3" />
              {t("favorites")}
            </button>
          )}
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setCategory(cat === category ? undefined : cat);
                setFavorites(false);
                setSelectedPostIndex(null);
              }}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                !favorites && category === cat
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(`categories.${cat}` as any)}
            </button>
          ))}
        </div>
      </div>

      {/* Carousel */}
      {isLoading ? (
        <div className="container mx-auto px-4">
          <FeedSkeleton />
        </div>
      ) : isError ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {t("error")}
        </p>
      ) : posts.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <div>
          {/* Embla viewport */}
          <div ref={emblaRef} className="overflow-hidden">
            <div className="flex gap-4 px-[10%]">
              {posts.map((post, i) => (
                <div
                  key={post.id}
                  className="flex-[0_0_80%] md:flex-[0_0_500px] min-w-0 h-[600px] transition-opacity duration-300"
                  style={{
                    opacity: i !== selectedIndex ? 0.6 : 1,
                  }}
                >
                  <PostCard
                    post={post}
                    onExpand={() => setSelectedPostIndex(i)}
                    compact
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Navigation — arrows + dots below carousel */}
          <div className="flex items-center justify-center gap-3 mt-4">
            <button
              onClick={scrollPrev}
              disabled={!canScrollPrev}
              className="hidden md:flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background/80 text-foreground backdrop-blur-sm transition-colors hover:bg-background disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5">
              {getDotIndices(posts.length, selectedIndex).map((i) => {
                const isEdge =
                  i === getDotIndices(posts.length, selectedIndex)[0] ||
                  i === getDotIndices(posts.length, selectedIndex).at(-1);
                const isSmall =
                  posts.length > MAX_DOTS && isEdge && i !== selectedIndex;
                return (
                  <button
                    key={i}
                    className={`rounded-full transition-all ${i === selectedIndex ? "h-2 w-2 bg-primary" : isSmall ? "h-1.5 w-1.5 bg-muted/60" : "h-2 w-2 bg-muted"}`}
                    onClick={() => emblaApi?.scrollTo(i)}
                  />
                );
              })}
            </div>
            <button
              onClick={scrollNext}
              disabled={!canScrollNext}
              className="hidden md:flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background/80 text-foreground backdrop-blur-sm transition-colors hover:bg-background disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal */}
      {selectedPostIndex !== null && posts[selectedPostIndex] && (
        <PostModal
          post={posts[selectedPostIndex]}
          onClose={() => setSelectedPostIndex(null)}
          onPrev={
            selectedPostIndex > 0 ? () => goToModalPost("prev") : undefined
          }
          onNext={
            selectedPostIndex < posts.length - 1
              ? () => goToModalPost("next")
              : undefined
          }
        />
      )}
    </section>
  );
}

function FeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-[14px] border border-border bg-card p-[18px]"
        >
          <div className="flex items-center gap-2.5 mb-3">
            <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
            <div className="flex-1">
              <div className="mb-1.5 h-3 w-28 animate-pulse rounded bg-muted" />
              <div className="h-2.5 w-16 animate-pulse rounded bg-muted" />
            </div>
            <div className="h-5 w-20 animate-pulse rounded-full bg-muted" />
          </div>
          <div className="mb-2 h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="space-y-1.5">
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
            <div className="h-3 w-4/6 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
