"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import { usePosts } from "@/hooks/use-posts";
import { FeedFilters } from "./feed-filters";
import { PostCard } from "./post-card";
import { PostModal } from "./post-modal";
import type { Post } from "@/types/api";

export function PostsFeed() {
  const t = useTranslations("feed");
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [playerId, setPlayerId] = useState<string | undefined>(undefined);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } =
    usePosts({
      category,
      playerId,
    });

  const posts = data?.pages.flat() ?? [];

  // Infinite scroll
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <section className="container mx-auto px-4 py-10">
      {/* Section header */}
      <div className="mb-5 flex items-center gap-2">
        <div className="h-5 w-0.5 shrink-0 rounded-sm bg-primary" />
        <span className="text-[11px] font-semibold uppercase tracking-[2px] text-primary">
          {t("title")}
        </span>
      </div>

      {/* Filters */}
      <div className="mb-6">
        <FeedFilters
          category={category}
          playerId={playerId}
          onCategoryChange={setCategory}
          onPlayerChange={setPlayerId}
        />
      </div>

      {/* Posts list */}
      {isLoading ? (
        <FeedSkeleton />
      ) : posts.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          Постов пока нет
        </p>
      ) : (
        <div className="flex flex-col gap-4 items-center justify-center">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onExpand={() => setSelectedPost(post)}
            />
          ))}
          {/* Sentinel for infinite scroll */}
          <div ref={sentinelRef} className="h-1" />
          {isFetchingNextPage && <FeedSkeleton count={2} />}
        </div>
      )}

      {/* Modal */}
      {selectedPost && (
        <PostModal post={selectedPost} onClose={() => setSelectedPost(null)} />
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
