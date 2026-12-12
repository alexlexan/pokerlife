"use client";

import { useMyMarkets } from "../api/use-my-markets";
import { predictionStats, splitMarkets } from "../lib/stats";
import { MarketGroups } from "./market-groups";
import { StatTiles } from "./stat-tiles";

/** `side` (invite + history on desktop) and `bottom` (history on mobile) are slots: widgets don't import each other. */
type MyPredictionsProps = { side: React.ReactNode; bottom: React.ReactNode };

export const MyPredictions = ({ side, bottom }: MyPredictionsProps) => {
  const { data, isPending } = useMyMarkets();
  const markets = data?.markets ?? [];
  const stakes = data?.stakes ?? [];
  const { active, settled } = splitMarkets(markets);
  const stats = predictionStats(markets, stakes);
  return (
    <div className="flex flex-col gap-8">
      <StatTiles stats={stats} marketsPending={isPending} />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_352px]">
        <div className="order-2 min-w-0 lg:order-1">
          {isPending ? (
            <div className="grid gap-4 md:grid-cols-2" aria-hidden>
              {[0, 1].map((i) => (
                <div key={i} className="h-[260px] animate-pulse rounded-tile bg-surface-2" />
              ))}
            </div>
          ) : (
            <MarketGroups active={active} settled={settled} stakes={stakes} profit={stats.profit} />
          )}
        </div>
        <div className="order-1 flex min-w-0 flex-col gap-5 lg:order-2">{side}</div>
        <div className="order-3 min-w-0 lg:hidden">{bottom}</div>
      </div>
    </div>
  );
};
