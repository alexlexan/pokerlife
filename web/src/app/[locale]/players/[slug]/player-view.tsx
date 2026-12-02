import { getTranslations } from "next-intl/server";
import type { PlayerDetail, PlayerResult } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { StatTile } from "@/components/ui/stat-tile";
import { TabPanels } from "@/components/ui/tab-panels";
import { ResultRow } from "@/components/players/result-row";
import { EarningsChart } from "@/components/players/earnings-chart";
import { bestResult, earningsByYear, finalTables } from "@/lib/derive";
import { formatMoney } from "@/lib/format";
import type { Locale } from "@/lib/seo";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { PlayerHeader } from "./player-header";
import { PlayerPosts } from "./player-posts";
import { ResultHistory } from "./result-history";

const RESULTS_PREVIEW = 10;
const ONLINE_MAX = 50;

/**
 * Player profile. Server-rendered: every tab (posts, results, stats) is in the HTML, the tab bar only
 * toggles visibility. Client islands: header (subscribe, stories), the post grid (opens the modal),
 * «Show all» of the result lists.
 */
export async function PlayerView({ player, locale }: { player: PlayerDetail; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "players" });
  const rank = player.rank ?? 0;
  const byDateDesc = (a: PlayerResult, b: PlayerResult) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0);
  // `player.results` covers the last 2 years; counts and stats come all-time from the API
  const results = player.results.filter((r) => !r.online).sort(byDateDesc);
  const onlineResults = player.results.filter((r) => r.online).sort(byDateDesc);
  const resultsTotal = player.resultsTotal ?? results.length;
  const onlineTotal = player.onlineResultsTotal ?? onlineResults.length;
  const finals = player.finalTablesTotal ?? finalTables(player.results);
  const best = player.bestResult !== undefined ? player.bestResult : bestResult(player.results);

  const history = (online: boolean, rows: PlayerResult[], total: number, preview: number) => {
    const shown = rows.slice(0, preview);
    return (
      <ResultHistory slug={player.slug} online={online} initial={rows} total={total} shownCount={shown.length}>
        {shown.map((r) => (
          <ResultRow key={r.id} result={r} locale={locale} />
        ))}
      </ResultHistory>
    );
  };

  const postsPanel = player.posts.length ? (
    <PlayerPosts
      posts={player.posts}
      player={{ id: player.id, slug: player.slug, nameEn: player.nameEn, nameRu: player.nameRu, photoUrl: player.photoUrl }}
    />
  ) : (
    <p className="py-16 text-center text-muted-foreground">{t("noPosts")}</p>
  );

  const resultsPanel = (
    <>
      {resultsTotal ? (
        <Tile className="mt-4">
          <div className="hidden grid-cols-[120px_1fr_70px_140px] gap-4 border-b border-ink/7 px-5 py-3 md:grid">
            {(["date", "tournament", "place", "prize"] as const).map((k, i) => (
              <span key={k} className={cn("eyebrow tracking-[0.12em]", i === 2 && "text-center", i === 3 && "text-right")}>
                {t(k)}
              </span>
            ))}
          </div>
          {history(false, results, resultsTotal, RESULTS_PREVIEW)}
        </Tile>
      ) : (
        <p className="py-16 text-center text-muted-foreground">{t("noResults")}</p>
      )}
      {onlineTotal > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-13 font-semibold text-brand">
            {t("online")} ({onlineTotal})
          </summary>
          <Tile className="mt-3">{history(true, onlineResults, onlineTotal, ONLINE_MAX)}</Tile>
        </details>
      )}
    </>
  );

  const statsPanel = (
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
        <StatTile label={t("cashes")} value={String(resultsTotal)} />
        {player.titles != null ? (
          <StatTile label={t("titles")} value={String(player.titles)} sub={t("finalsSub", { count: finals })} />
        ) : (
          <StatTile label={t("finals")} value={String(finals)} />
        )}
      </div>
      {resultsTotal > 0 && (
        <Tile className="p-5">
          <EarningsChart years={player.earningsByYear ?? earningsByYear(player.results)} locale={locale} label={t("byYear")} />
        </Tile>
      )}
    </div>
  );

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PlayerHeader player={player} rank={rank} />

      <TabPanels
        className="mx-auto mt-6 max-w-[960px] md:mt-7"
        panelsClassName="mx-auto max-w-[960px] pt-1.5"
        initial="posts"
        items={[
          { value: "posts", label: t("posts"), count: player.postsCount ?? player.posts.length },
          { value: "results", label: t("results"), count: resultsTotal },
          { value: "stats", label: t("stats") },
        ]}
        panels={{ posts: postsPanel, results: resultsPanel, stats: statsPanel }}
      />
    </div>
  );
}
