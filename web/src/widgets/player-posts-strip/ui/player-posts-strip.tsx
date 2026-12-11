"use client";

import { useTranslations } from "next-intl";
import { signIn, useSession } from "next-auth/react";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Tile } from "@/components/ui/tile";
import { useOpenPost } from "@/features/open-post";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { usePlayerPosts } from "../model/use-player-posts";
import { useStripScroll } from "../model/use-strip-scroll";
import { PlayerPostCard } from "./player-post-card";
import { StripArrow } from "./strip-arrow";
import { StripRow } from "./strip-row";

type PlayerPostsStripProps = {
  className?: string;
};

const CardSkeleton = () => <Tile className="h-full animate-pulse bg-surface-2" />;

/**
 * «Игроки пишут»: players' own posts (Telegram, X), kept apart from the news feed — a horizontal strip above it.
 * Cards have one height; a long post is cut with «читать дальше», and any card opens the post modal
 * (prev/next walk this strip's list).
 */
export const PlayerPostsStrip = ({ className }: PlayerPostsStripProps) => {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const feed = usePlayerPosts();
  const open = useOpenPost(`players:${feed.mine}`, feed.posts, feed.loadMore);
  const { ref: scrollerRef, edges, onScroll, page, toStart } = useStripScroll(feed.posts.length, feed.loadMore);

  // Nothing from players at all — no empty band on the home page (the "following" tab keeps it, with a note).
  if (!feed.mine && !feed.isLoading && (feed.isError || feed.posts.length === 0)) return null;

  const onTab = (tab: string) => {
    if (tab === "mine" && !session) {
      void signIn("google");
      return;
    }
    feed.setMine(tab === "mine");
    toStart();
  };

  return (
    <section
      aria-labelledby="players-strip-title"
      className={cn(
        "border-y border-brand/25 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent-brand)_9%,var(--surface)),var(--background))] py-5 md:py-6",
        className,
      )}
    >
      <div className={cn(PAGE, "mb-4 flex items-center justify-between gap-3")}>
        <h2 id="players-strip-title" className="min-w-0 truncate text-[17px] md:text-xl">
          {t("playersTitle")}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          <SegmentedTabs
            className="rounded-full border border-line bg-surface p-0.5"
            value={feed.mine ? "mine" : "all"}
            onChange={onTab}
            items={[
              { value: "all", label: t("all") },
              { value: "mine", label: t("playersMine") },
            ]}
          />
          <StripArrow side="left" label={t("prev")} disabled={edges.start} onClick={() => page(-1)} />
          <StripArrow side="right" label={t("next")} disabled={edges.end && !feed.hasNextPage} onClick={() => page(1)} />
        </div>
      </div>

      {feed.isLoading ? (
        <StripRow>
          {Array.from({ length: 4 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </StripRow>
      ) : feed.posts.length === 0 ? (
        <p className={cn(PAGE, "py-10 text-center text-sm text-muted-foreground")}>
          {feed.isError ? t("error") : t("playersEmptyMine")}
        </p>
      ) : (
        <StripRow ref={scrollerRef} onScroll={onScroll}>
          {feed.posts.map((post, i) => (
            <PlayerPostCard key={post.id} post={post} onOpen={() => open(i)} />
          ))}
          {feed.isFetchingNextPage && <CardSkeleton />}
        </StripRow>
      )}
    </section>
  );
};
