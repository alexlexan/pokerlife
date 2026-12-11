"use client";

import { useTranslations } from "next-intl";
import { useFeedView } from "@/features/feed-view";
import { useOpenPost } from "@/features/open-post";
import { useFeed } from "../model/use-feed";
import { useFeedChunks } from "../model/use-feed-chunks";
import { PostCard } from "./card/post-card";
import { FeedFilters } from "./feed-filters";
import { FeedLoading, FeedSkeleton } from "./feed-skeletons";
import { PostsCarousel } from "./posts-carousel";

/** The home page's news feed: filters, then the posts as a carousel or a grid (the reader's choice, remembered). */
export const PostsFeed = () => {
  const t = useTranslations("feed");
  const [view, setView] = useFeedView();
  const feed = useFeed();
  const { posts, loadMore } = feed;
  const open = useOpenPost(`feed:${feed.feedKey}`, posts, loadMore);
  const { limit, sentinelRef } = useFeedChunks(feed.feedKey, posts.length, loadMore);
  const grid = view === "grid" && posts.length > 0;

  const list = () => {
    if (feed.isLoading) return <FeedLoading view={view} />;
    if (posts.length === 0) {
      return <p className="py-12 text-center text-sm text-muted-foreground">{t(feed.isError ? "error" : "empty")}</p>;
    }
    if (view === "grid") {
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.slice(0, limit).map((post, i) => (
            <PostCard key={post.id} post={post} eager={i === 0} onExpand={() => open(i)} />
          ))}
        </div>
      );
    }
    const carousel = <PostsCarousel posts={posts} onExpand={open} onNearEnd={loadMore} />;
    if (view === "carousel") return carousel;
    // before hydration the stored view is unknown: the carousel (default), which CSS swaps for a grid
    // skeleton when <html data-feed-view="grid"> — the real grid renders right after hydration
    return (
      <>
        <div className="[html[data-feed-view=grid]_&]:hidden">{carousel}</div>
        <FeedSkeleton className="mt-0 hidden [html[data-feed-view=grid]_&]:grid" />
      </>
    );
  };

  return (
    <section>
      <FeedFilters filter={feed.filter} onFilter={feed.setFilter} view={view} onView={setView} />
      {list()}
      {grid && (limit < posts.length || feed.hasNextPage) && <div ref={sentinelRef} className="h-px" />}
      {grid && feed.isFetchingNextPage && limit >= posts.length && <FeedSkeleton count={3} />}
    </section>
  );
};
