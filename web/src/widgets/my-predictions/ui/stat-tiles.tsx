"use client";

import { useFormatter, useTranslations } from "next-intl";
import { StatTile } from "@/components/ui/stat-tile";
import { useMyPoints } from "@/hooks/use-points";
import { formatNumber } from "@/lib/format";
import { useMyReferrals } from "@/features/invite-friends";
import type { PredictionStats } from "../lib/stats";

type StatTilesProps = { stats: PredictionStats };

export const StatTiles = ({ stats }: StatTilesProps) => {
  const t = useTranslations("me.predictions");
  const format = useFormatter();
  const { data: points } = useMyPoints();
  const { data: refs } = useMyReferrals();
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
      <StatTile
        tone="accent"
        label={t("balance")}
        value={formatNumber(format, points?.points ?? 0)}
        sub={points?.rank ? t("rank", { rank: points.rank }) : t("noRank")}
      />
      <StatTile label={t("inPlay")} value={formatNumber(format, points?.inStakes ?? 0)} sub={t("inOpen", { count: stats.openMarkets })} />
      <StatTile label={t("guessed")} value={t("guessedValue", { won: stats.guessed, total: stats.resolved })} sub={t("waiting", { count: stats.waiting })} />
      <StatTile
        label={t("fromReferrals")}
        value={`+${formatNumber(format, refs?.earned ?? 0)}`}
        sub={t("friends", { count: refs?.count ?? 0 })}
      />
    </div>
  );
};
