"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { Star } from "lucide-react";
import { usePosts } from "@/hooks/use-posts";
import { Chip } from "@/components/ui/chip";
import { PostCard } from "./post-card";
import { PostModal } from "./post-modal";

const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;

export function PostsFeed() {
  const t = useTranslations("feed");
  const { data: session } = useSession();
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
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h2 className="text-2xl md:text-[26px]">{t("title")}</h2>
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Chip active={!favorites && !category} onClick={() => pick()}>
            {t("all")}
          </Chip>
          {session && (
            <Chip active={favorites} onClick={() => pick(undefined, !favorites)}>
              <Star className="size-3.5" />
              {t("favorites")}
            </Chip>
          )}
          {CATEGORIES.map((c) => (
            <Chip key={c} active={!favorites && category === c} onClick={() => pick(category === c ? undefined : c)}>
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, i) => (
            <PostCard key={post.id} post={post} onExpand={() => setSelected(i)} />
          ))}
        </div>
      )}

      <div ref={sentinel} className="h-px" />
      {isFetchingNextPage && <FeedSkeleton count={3} />}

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
