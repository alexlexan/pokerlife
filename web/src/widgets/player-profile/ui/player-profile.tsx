import { visibleInLocale } from "@/entities/post";
import { getTranslations } from "next-intl/server";
import type { PlayerDetail } from "@/types/api";
import { TabPanels } from "@/components/ui/tab-panels";
import type { Locale } from "@/lib/seo";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { PlayerHeader } from "./player-header";
import { PlayerPosts } from "./player-posts";
import { ResultsPanel } from "./results-panel";
import { StatsPanel } from "./stats-panel";

type PlayerProfileProps = {
  player: PlayerDetail;
  locale: Locale;
};

/**
 * Player profile. Server-rendered: every tab (posts, results, stats) is in the HTML, the tab bar only
 * toggles visibility. Client islands: header (subscribe, stories), the post grid (opens the modal),
 * «Show all» of the result lists.
 */
export const PlayerProfile = async ({ player, locale }: PlayerProfileProps) => {
  const t = await getTranslations({ locale, namespace: "players" });
  const rank = player.rank ?? 0;
  // `player.results` covers the last 2 years; counts and stats come all-time from the API
  const cashes = player.resultsTotal ?? player.results.filter((r) => !r.online).length;
  const postsCount = player.postsCount ?? player.posts.length;

  // on /en without the posts that mean nothing without their Russian-text images
  const posts = visibleInLocale(player.posts, locale);
  const postsPanel = posts.length ? (
    <PlayerPosts
      posts={posts}
      player={{ id: player.id, slug: player.slug, nameEn: player.nameEn, nameRu: player.nameRu, photoUrl: player.photoUrl }}
    />
  ) : (
    <p className="py-16 text-center text-muted-foreground">{t("noPosts")}</p>
  );

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PlayerHeader player={player} rank={rank} />

      <TabPanels
        className="mx-auto mt-6 max-w-[960px] md:mt-7"
        panelsClassName="mx-auto max-w-[960px] pt-1.5"
        initial="posts"
        items={[
          { value: "posts", label: t("posts"), count: postsCount },
          { value: "results", label: t("results"), count: cashes },
          { value: "stats", label: t("stats") },
        ]}
        panels={{
          posts: postsPanel,
          results: <ResultsPanel player={player} locale={locale} total={cashes} />,
          stats: <StatsPanel player={player} locale={locale} rank={rank} cashes={cashes} />,
        }}
      />
    </div>
  );
};
