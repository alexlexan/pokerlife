"use client";

import { useFormatter, useTranslations } from "next-intl";
import { StatTile } from "@/components/ui/stat-tile";
import { useMyPoints } from "@/hooks/use-points";
import { formatNumber } from "@/lib/format";
import { useMyReferrals } from "@/features/invite-friends";
import type { PredictionStats } from "../lib/stats";

const DASH = "—";

type StatTilesProps = { stats: PredictionStats; marketsPending: boolean };

export const StatTiles = ({ stats, marketsPending }: StatTilesProps) => {
  const t = useTranslations("me.predictions");
  const format = useFormatter();
  const { data: points, isPending: pointsPending } = useMyPoints();
  const { data: refs, isPending: refsPending } = useMyReferrals();
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
      <StatTile
        tone="accent"
        label={t("balance")}
        value={pointsPending ? DASH : formatNumber(format, points?.points ?? 0)}
        sub={pointsPending ? "" : points?.rank ? t("rank", { rank: points.rank }) : t("noRank")}
      />
      <StatTile
        label={t("inPlay")}
        value={pointsPending ? DASH : formatNumber(format, points?.inStakes ?? 0)}
        sub={marketsPending ? "" : t("inOpen", { count: stats.openMarkets })}
      />
      <StatTile
        label={t("guessed")}
        value={marketsPending ? DASH : t("guessedValue", { won: stats.guessed, total: stats.resolved })}
        sub={marketsPending ? "" : t("waiting", { count: stats.waiting })}
      />
      <StatTile
        label={t("fromReferrals")}
        value={refsPending ? DASH : `+${formatNumber(format, refs?.earned ?? 0)}`}
        sub={refsPending ? "" : t("friends", { count: refs?.count ?? 0 })}
      />
    </div>
  );
};
