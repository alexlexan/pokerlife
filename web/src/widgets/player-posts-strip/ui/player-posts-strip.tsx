"use client";

import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { goToSignIn } from "@/shared/api";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Tile } from "@/components/ui/tile";
import { useOpenPost } from "@/features/open-post";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { usePlayerPosts, type StripTab } from "../model/use-player-posts";
import { useStripScroll } from "../model/use-strip-scroll";
import { PlayerPostCard } from "./player-post-card";
import { StripArrow } from "./strip-arrow";
import { StripRow } from "./strip-row";

type PlayerPostsStripProps = {
  className?: string;
};

const CardSkeleton = () => <Tile className="h-full animate-pulse bg-surface-2" />;

/**
 * «Лента»: short social posts — players' own channels (Telegram, X) and media accounts' X posts — kept apart from
 * «Новости», a horizontal strip above them. Tabs: all / players only / the accounts the viewer follows.
 * Cards have one height; a long post is cut with «читать дальше», and any card opens the post modal
 * (prev/next walk this strip's list).
 */
export const PlayerPostsStrip = ({ className }: PlayerPostsStripProps) => {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const feed = usePlayerPosts();
  const open = useOpenPost(`strip:${feed.tab}`, feed.posts, feed.loadMore);
  const { ref: scrollerRef, edges, onScroll, page, toStart } = useStripScroll(feed.posts.length, feed.loadMore);

  // Nothing at all — no empty band on the home page (the other tabs keep it, with a note).
  if (feed.tab === "all" && !feed.isLoading && (feed.isError || feed.posts.length === 0)) return null;

  const onTab = (tab: string) => {
    if (tab === "mine" && !session) {
      goToSignIn();
      return;
    }
    feed.setTab(tab as StripTab);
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
        <h2 id="players-strip-title" className="shrink-0 text-[17px] md:text-xl">
          {t("playersTitle")}
        </h2>
        {/* the tabs give way on the narrowest phones (they scroll), the short title never does */}
        <div className="flex min-w-0 items-center gap-2">
          <SegmentedTabs
            className="rounded-full border border-line bg-surface p-0.5"
            value={feed.tab}
            onChange={onTab}
            items={[
              { value: "all", label: t("all") },
              { value: "players", label: t("stripPlayers") },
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
          {feed.isError ? t("error") : feed.tab === "mine" ? t("playersEmptyMine") : t("empty")}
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
