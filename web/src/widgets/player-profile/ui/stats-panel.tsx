import { getTranslations } from "next-intl/server";
import type { PlayerDetail } from "@/types/api";
import { StatTile } from "@/components/ui/stat-tile";
import { Tile } from "@/components/ui/tile";
import { EarningsChart, bestResult, earningsByYear, finalTables } from "@/entities/player";
import { formatMoney } from "@/lib/format";
import type { Locale } from "@/lib/seo";

type StatsPanelProps = {
  player: PlayerDetail;
  locale: Locale;
  rank: number;
  /** All-time live cashes. */
  cashes: number;
};

/** Earnings, best cash, cashes, titles / final tables, and the earnings-by-year chart. All-time numbers come from the API. */
export const StatsPanel = async ({ player, locale, rank, cashes }: StatsPanelProps) => {
  const t = await getTranslations({ locale, namespace: "players" });
  const finals = player.finalTablesTotal ?? finalTables(player.results);
  const best = player.bestResult !== undefined ? player.bestResult : bestResult(player.results);

  return (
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
        <StatTile label={t("cashes")} value={String(cashes)} />
        {player.titles != null ? (
          <StatTile label={t("titles")} value={String(player.titles)} sub={t("finalsSub", { count: finals })} />
        ) : (
          <StatTile label={t("finals")} value={String(finals)} />
        )}
      </div>
      {cashes > 0 && (
        <Tile className="p-5">
          <EarningsChart years={player.earningsByYear ?? earningsByYear(player.results)} locale={locale} label={t("byYear")} />
        </Tile>
      )}
    </div>
  );
};
