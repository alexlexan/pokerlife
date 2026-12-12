"use client";

import { Check } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/avatar";
import { formatNumber } from "@/lib/format";
import { outcomeLabel } from "@/lib/markets";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { MarketOutcome } from "@/types/api";
import { Coin } from "@/entities/points";

export type OutcomeState = "default" | "selected" | "won" | "lost";

/**
 * One outcome: a bar filled by its share of the pool, optional player photo, label + points staked, percent.
 * `stake` = the signed-in user's points on it (amber chip). With `onSelect` it is a button (market page).
 */
export function OutcomeRow({
  outcome,
  locale,
  state = "default",
  stake,
  onSelect,
}: {
  outcome: MarketOutcome;
  locale: string;
  state?: OutcomeState;
  stake?: number;
  onSelect?: () => void;
}) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const label = outcomeLabel(outcome, locale);
  const Tag = onSelect ? "button" : "div";

  return (
    <Tag
      {...(onSelect ? { type: "button" as const, onClick: onSelect, "aria-pressed": state === "selected" } : {})}
      className={cn(
        "relative flex min-h-14 w-full items-center gap-3 overflow-hidden rounded-2xl border border-transparent bg-surface-2/70 px-3.5 py-2 text-left",
        onSelect && cn("cursor-pointer transition-colors hover:border-ink/14", FOCUS_RING),
        state === "selected" && "border-brand hover:border-brand",
        state === "won" && "border-live/60",
        state === "lost" && "opacity-55",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 border-r border-ink/10 bg-ink/6",
          state === "selected" && "border-brand/40 bg-brand/14",
          state === "won" && "border-live/40 bg-live/20",
        )}
        style={{ width: `${Math.max(outcome.pct, 1)}%` }}
      />
      {outcome.player && <Avatar src={outcome.player.photoUrl} name={label} className="relative size-8" />}
      <span className="relative min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{label}</span>
        <span className="block truncate text-xs-plus text-muted-foreground">{t("points", { points: formatNumber(format, outcome.pool) })}</span>
      </span>
      {stake != null && stake > 0 && (
        <span title={t("yourStake", { points: formatNumber(format, stake) })} className="relative flex shrink-0 items-center gap-1 rounded-full bg-live/15 px-2 py-0.5 text-xs-plus font-semibold text-live">
          <Coin className="size-3" />
          {formatNumber(format, stake)}
        </span>
      )}
      {state === "won" && <Check className="relative size-4 shrink-0 text-live" aria-label={t("won")} />}
      <span className={cn("num relative shrink-0 text-xl", state === "selected" && "text-brand")}>{outcome.pct}%</span>
    </Tag>
  );
}
