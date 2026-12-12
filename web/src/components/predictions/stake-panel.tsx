"use client";

import { useEffect, useState } from "react";
import { Coins } from "lucide-react";
import { useSession } from "next-auth/react";
import { goToSignIn } from "@/shared/api";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/avatar";
import { pill } from "@/components/ui/pill";
import { useNow } from "@/shared/lib";
import { useMyPoints } from "@/entities/points";
import { usePlaceStake } from "@/hooks/use-points";
import { ApiError } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { acceptsStakes, expectedPayout, newRequestId, outcomeLabel, quickAmounts } from "@/lib/markets";
import { cn } from "@/lib/utils";
import type { MarketDetail } from "@/types/api";

const ERRORS: Record<string, "notEnough" | "marketClosed" | "banned"> = { not_enough_points: "notEnough", market_closed: "marketClosed", banned: "banned" };

/** Placing a stake on the picked outcome: amount, quick adds, expected payout. Guests get a sign-in button. */
export function StakePanel({ market, outcomeId, onPlaced }: { market: MarketDetail; outcomeId: string | null; onPlaced?: () => void }) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const locale = useLocale();
  const now = useNow();
  const { status } = useSession();
  const { data: me } = useMyPoints();
  const place = usePlaceStake(market.slug);
  const { reset } = place;
  // null = the default amount, min(10, balance): it follows the balance until the user types or after a stake
  const [typed, setTyped] = useState<number | null>(null);
  useEffect(() => reset(), [outcomeId, reset]);

  if (!acceptsStakes(market, now)) return <p className="text-sm text-muted-foreground">{t("marketClosed")}</p>;
  if (status === "loading") return <div className="h-64 animate-pulse rounded-2xl bg-surface-2" />;
  if (status === "unauthenticated") {
    return (
      <button type="button" className={cn(pill({ tone: "solid", size: "md" }), "w-full")} onClick={goToSignIn}>
        {t("signIn")}
      </button>
    );
  }

  const loading = !me; // balance not loaded yet: no «not enough», button disabled
  const balance = me?.points ?? 0;
  const amount = typed ?? Math.min(10, balance);
  const setAmount = (v: number) => {
    reset();
    setTyped(v);
  };
  const outcome = market.outcomes.find((o) => o.id === outcomeId) ?? null;
  const valid = !loading && Number.isInteger(amount) && amount >= 1 && amount <= balance && outcome !== null;
  const code = place.error instanceof ApiError ? place.error.code : null;
  const n = (v: number) => formatNumber(format, v);

  const submit = () => {
    if (!outcome) return;
    place.mutate(
      { outcomeId: outcome.id, amount, requestId: newRequestId() },
      {
        onSuccess: () => {
          setTyped(null); // back to min(10, new balance)
          onPlaced?.();
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {outcome && (
        <div className="flex items-center gap-3 rounded-2xl border border-brand/50 bg-brand/10 px-3.5 py-2.5">
          {outcome.player && <Avatar src={outcome.player.photoUrl} name={outcomeLabel(outcome, locale)} className="size-9" />}
          <div className="min-w-0">
            <div className="truncate text-15 font-semibold">{outcomeLabel(outcome, locale)}</div>
            <div className="text-xs text-muted-foreground">{outcome.pct}%</div>
          </div>
        </div>
      )}
      <label className="flex flex-col gap-2 text-13 font-semibold">
        {t("amount")}
        <span className="flex items-center gap-2.5 rounded-2xl border border-ink/12 bg-surface-2/60 px-4 py-2.5 focus-within:border-brand">
          <Coins className="size-5 shrink-0 text-live" />
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={balance}
            disabled={loading}
            value={Number.isFinite(amount) ? amount : ""}
            onChange={(e) => setAmount(Math.floor(Number(e.target.value)))}
            className="num w-full min-w-0 bg-transparent text-[26px] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
          />
          {!loading && <span className="shrink-0 text-xs font-normal text-muted-foreground">/ {n(balance)}</span>}
        </span>
      </label>
      <div className="grid grid-cols-4 gap-1.5">
        {quickAmounts(balance).map((q) => (
          <button key={q} type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={() => setAmount(Math.min(balance, (amount || 0) + q))}>
            +{q}
          </button>
        ))}
        <button type="button" disabled={loading} className={cn(pill({ tone: "ghost", size: "sm" }), "col-start-4")} onClick={() => setAmount(balance)}>
          {t("all")}
        </button>
      </div>
      {outcome && valid && (
        <div className="border-t border-ink/8 pt-3 text-15 font-semibold text-live">
          {t("payoutIfWin", { points: n(expectedPayout(amount, outcome.pool, market.pool)) })}
        </div>
      )}
      <button type="button" disabled={!valid || place.isPending} onClick={submit} className={cn(pill({ tone: "solid", size: "md" }), "h-12 w-full")}>
        {t("place", { points: Number.isFinite(amount) && amount > 0 ? n(amount) : "" })}
      </button>
      {!loading && amount > balance && <p className="text-xs text-destructive">{t("notEnough")}</p>}
      {place.isError && <p className="text-xs text-destructive">{t(code && ERRORS[code] ? ERRORS[code] : "error")}</p>}
      {place.isSuccess && <p className="text-13 font-semibold text-live">{t("placed")}</p>}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t("noCancel")}. {t("pointsNote")}
      </p>
    </div>
  );
}
