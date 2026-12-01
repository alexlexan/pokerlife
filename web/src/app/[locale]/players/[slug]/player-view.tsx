"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PlayerDetail, PlayerPost, PlayerResult, Post } from "@/types/api";
import { usePlayer, usePlayers } from "@/hooks/use-players";
import { useStories } from "@/hooks/use-stories";
import { useSeenStories } from "@/hooks/use-seen-stories";
import { Tile } from "@/components/ui/tile";
import { StatTile } from "@/components/ui/stat-tile";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { ProfileHeader } from "@/components/players/profile-header";
import { PostGridTile } from "@/components/players/post-grid-tile";
import { ResultRow } from "@/components/players/result-row";
import { EarningsChart } from "@/components/players/earnings-chart";
import { StoryRail } from "@/components/stories/story-rail";
import { StoryViewer } from "@/components/stories/story-viewer";
import { PostModal } from "@/components/feed/post-modal";
import { bestResult, finalTables, formatMoney, rankByEarnings } from "@/lib/derive";
import { groupStories, type StoryGroup } from "@/lib/stories";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Tab = "posts" | "results" | "stats";
const RESULTS_PREVIEW = 10;
const ONLINE_MAX = 50;

/** Player post → feed Post shape, so the shared PostModal can open it. */
function toPost(post: PlayerPost, player: PlayerDetail): Post {
  return {
    ...post,
    likedByMe: false,
    player: { id: player.id, slug: player.slug, nameEn: player.nameEn, nameRu: player.nameRu, photoUrl: player.photoUrl },
    mediaSource: null,
  };
}

export function PlayerView({ slug }: { slug: string }) {
  const locale = useLocale();
  const t = useTranslations("players");
  const { data: player, isLoading } = usePlayer(slug);
  const { data: players } = usePlayers();
  const { data: stories } = useStories({ player: slug });
  const { seen, markSeen } = useSeenStories();
  const [tab, setTab] = useState<Tab>("posts");
  const [showAll, setShowAll] = useState(false);
  const [openPost, setOpenPost] = useState<number | null>(null);
  const [viewer, setViewer] = useState<{ groups: StoryGroup[]; start: number } | null>(null);
  const groups = useMemo(() => groupStories(stories ?? [], seen), [stories, seen]);

  if (isLoading) return <ProfileSkeleton />;
  if (!player) return <div className={cn(PAGE, "py-16 text-center text-muted-foreground")}>{t("notFound")}</div>;

  const rank = rankByEarnings(players ?? []).findIndex((p) => p.slug === player.slug) + 1;
  const byDateDesc = (a: PlayerResult, b: PlayerResult) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0);
  const results = player.results.filter((r) => !r.online).sort(byDateDesc);
  const onlineResults = player.results.filter((r) => r.online).sort(byDateDesc);
  const visibleResults = showAll ? results : results.slice(0, RESULTS_PREVIEW);
  const best = bestResult(player.results);
  const posts = player.posts.map((p) => toPost(p, player));
  const latestGroup = groups[0];

  return (
    <div className={cn(PAGE, "pb-16")}>
      <ProfileHeader
        player={player}
        rank={rank}
        storyCount={latestGroup?.stories.length ?? 0}
        storiesSeen={latestGroup?.seen ?? true}
        onOpenStories={() => setViewer({ groups, start: 0 })}
      />

      {groups.length > 0 && (
        <div className="mx-auto mt-7 max-w-[960px] md:mt-9">
          <StoryRail labels="day" groups={groups} onOpen={(start) => setViewer({ groups, start })} />
        </div>
      )}

      <UnderlineTabs
        className="mx-auto mt-6 max-w-[960px] md:mt-7"
        value={tab}
        onChange={setTab}
        items={[
          { value: "posts", label: t("posts"), count: player.postsCount ?? player.posts.length },
          { value: "results", label: t("results"), count: results.length },
          { value: "stats", label: t("stats") },
        ]}
      />

      <div className="mx-auto max-w-[960px] pt-1.5">
        {tab === "posts" &&
          (player.posts.length ? (
            <div className="-mx-4 grid grid-cols-3 gap-0.5 md:mx-0 md:gap-1.5">
              {player.posts.map((post, i) => (
                <PostGridTile key={post.id} post={post} onClick={() => setOpenPost(i)} />
              ))}
            </div>
          ) : (
            <p className="py-16 text-center text-muted-foreground">{t("noPosts")}</p>
          ))}

        {tab === "results" && (
          <>
          {results.length ? (
            <Tile className="mt-4">
              <div className="hidden grid-cols-[120px_1fr_70px_140px] gap-4 border-b border-ink/7 px-5 py-3 md:grid">
                {(["date", "tournament", "place", "prize"] as const).map((k, i) => (
                  <span key={k} className={cn("eyebrow tracking-[0.12em]", i === 2 && "text-center", i === 3 && "text-right")}>
                    {t(k)}
                  </span>
                ))}
              </div>
              {visibleResults.map((r) => (
                <ResultRow key={r.id} result={r} locale={locale} />
              ))}
              {results.length > RESULTS_PREVIEW && !showAll && (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="w-full cursor-pointer py-4 text-center text-[13px] font-semibold text-brand"
                >
                  {t("showAll", { count: results.length })}
                </button>
              )}
            </Tile>
          ) : (
            <p className="py-16 text-center text-muted-foreground">{t("noResults")}</p>
          )}
          {onlineResults.length > 0 && (
            <details className="mt-6">
              <summary className="cursor-pointer text-[13px] font-semibold text-brand">
                {t("online")} ({onlineResults.length})
              </summary>
              <Tile className="mt-3">
                {onlineResults.slice(0, ONLINE_MAX).map((r) => (
                  <ResultRow key={r.id} result={r} locale={locale} />
                ))}
              </Tile>
            </details>
          )}
          </>
        )}

        {tab === "stats" && (
          <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_360px]">
            <div className="grid grid-cols-2 gap-2.5 md:gap-4">
              <StatTile
                tone="accent"
                label={t("earnings")}
                value={player.totalLive != null ? formatMoney(player.totalLive, "USD", locale) : "—"}
                sub={rank > 0 ? t("rank", { rank }) : undefined}
              />
              <StatTile
                label={t("best")}
                value={best?.prize != null ? formatMoney(best.prize, best.currency ?? "USD", locale) : "—"}
                sub={best?.tournamentName ?? undefined}
              />
              <StatTile label={t("cashes")} value={String(results.length)} />
              {player.titles != null ? (
                <StatTile label={t("titles")} value={String(player.titles)} sub={t("finalsSub", { count: finalTables(player.results) })} />
              ) : (
                <StatTile label={t("finals")} value={String(finalTables(player.results))} />
              )}
            </div>
            {results.length > 0 && (
              <Tile className="p-5">
                <EarningsChart results={player.results} locale={locale} label={t("byYear")} />
              </Tile>
            )}
          </div>
        )}
      </div>

      {openPost !== null && posts[openPost] && (
        <PostModal
          post={posts[openPost]}
          onClose={() => setOpenPost(null)}
          onPrev={openPost > 0 ? () => setOpenPost(openPost - 1) : undefined}
          onNext={openPost < posts.length - 1 ? () => setOpenPost(openPost + 1) : undefined}
        />
      )}

      {viewer && (
        <StoryViewer groups={viewer.groups} startGroup={viewer.start} onSeen={markSeen} onClose={() => setViewer(null)} />
      )}
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className={cn(PAGE, "pb-16")}>
      <div className="mx-auto flex max-w-[960px] items-center gap-5 pt-6 md:gap-14 md:pt-11">
        <div className="size-[92px] animate-pulse rounded-full bg-surface-2 md:size-[168px]" />
        <div className="flex-1 space-y-3">
          <div className="h-7 w-56 animate-pulse rounded bg-surface-2" />
          <div className="h-4 w-72 animate-pulse rounded bg-surface-2" />
          <div className="h-4 w-full max-w-[520px] animate-pulse rounded bg-surface-2" />
        </div>
      </div>
      <div className="mx-auto mt-10 grid max-w-[960px] grid-cols-3 gap-1.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="aspect-square animate-pulse rounded-md bg-surface-2" />
        ))}
      </div>
    </div>
  );
}
