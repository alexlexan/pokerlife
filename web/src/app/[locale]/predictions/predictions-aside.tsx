"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ShoppingBag } from "lucide-react";
import { useSession } from "next-auth/react";
import { goToSignIn } from "@/shared/api";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LeaderRow } from "@/components/predictions/leader-row";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";
import { Coin, useMyPoints } from "@/entities/points";
import { useCheckin } from "@/features/daily-checkin";
import { useMyStakes } from "@/hooks/use-points";
import { formatNumber } from "@/lib/format";
import { marketQuestion, outcomeLabel } from "@/lib/markets";
import { leaderboardQuery } from "@/lib/queries";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

type SpendOnLinkProps = { className?: string };

/** «На что потратить» → /shop: the row under the balance (and under «Войти» for guests). */
const SpendOnLink = ({ className }: SpendOnLinkProps) => {
  const t = useTranslations("predictions");
  return (
    <Link
      href="/shop"
      className={cn("flex items-center gap-3 rounded-xl bg-surface-2 px-3.5 py-3 transition-colors hover:bg-surface-2/70", FOCUS_RING, className)}
    >
      <ShoppingBag aria-hidden className="size-5 shrink-0 text-brand-text" />
      <span className="min-w-0 flex-1">
        <b className="block text-13 font-semibold">{t("spendOn")}</b>
        <span className="block text-xs text-muted-foreground">{t("spendOnSub")}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
};

/** /predictions sidebar: balance + check-in, my last predictions, top 5 leaders. Guests see a sign-in button instead. */
export function PredictionsAside() {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const locale = useLocale();
  const { status } = useSession();
  const { data: me } = useMyPoints();
  const { data: mine } = useMyStakes();
  const { data: board } = useQuery(leaderboardQuery());
  const checkin = useCheckin();
  const n = (v: number) => formatNumber(format, v);

  return (
    <aside className="flex min-w-0 flex-col gap-4">
      {status === "loading" ? (
        <div className="h-56 animate-pulse rounded-tile bg-surface-2" />
      ) : status === "unauthenticated" ? (
        <Tile className="flex flex-col gap-4 p-5">
          <p className="text-sm text-muted-foreground">{t("pointsNote")}</p>
          <button type="button" className={cn(pill({ tone: "solid", size: "md" }), "w-full")} onClick={goToSignIn}>
            {t("signIn")}
          </button>
          <SpendOnLink />
        </Tile>
      ) : (
        me && (
          <Tile className="p-5">
            <span className="eyebrow">{t("balance")}</span>
            <div className="mt-2 flex items-center gap-2.5">
              <Coin className="size-7 border-[3px]" />
              <span className="num text-[44px] leading-none">{n(me.points)}</span>
            </div>
            <div className="mt-2 text-13 text-muted-foreground">
              {t("inStakes")}: {n(me.inStakes)}
              {me.rank != null && ` · ${t("rank")} ${n(me.rank)}`}
            </div>
            <button
              type="button"
              disabled={!me.checkinAvailable || checkin.isPending}
              onClick={() => checkin.mutate()}
              className={cn(pill({ tone: "solid", size: "md" }), "mt-4 w-full disabled:border-transparent disabled:bg-surface-2 disabled:text-muted-foreground disabled:opacity-100")}
            >
              {me.checkinAvailable ? t("checkin") : t("checkinDone")}
            </button>
            <SpendOnLink className="mt-3" />
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t("pointsNote")}</p>
          </Tile>
        )
      )}

      {me && (
        <Tile className="p-5">
          <h2 className="text-lg">{t("myStakes")}</h2>
          {mine?.stakes.length ? (
            <ul className="mt-2 flex flex-col">
              {mine.stakes.slice(0, 5).map((s) => (
                <li key={s.id} className="flex items-center gap-3 border-t border-ink/8 py-2.5 text-13 first:border-t-0">
                  <Link href={`/predictions/${s.market.slug}`} className="min-w-0 flex-1 hover:text-brand">
                    <span className="block truncate font-semibold">{outcomeLabel(s.outcome, locale)}</span>
                    <span className="block truncate text-xs text-muted-foreground">{marketQuestion(s.market, locale)}</span>
                  </Link>
                  <span className="num shrink-0 text-sm">
                    {s.payout != null ? <span className={s.payout > 0 ? "text-live" : "text-muted-foreground"}>{n(s.payout)}</span> : n(s.amount)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-13 text-muted-foreground">{t("noStakes")}</p>
          )}
        </Tile>
      )}

      {!!board?.leaders.length && (
        <Tile className="p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg">{t("leaders")}</h2>
            <Link href="/predictions/leaderboard" className="text-13 font-semibold text-brand">
              {t("allLeaders")}
            </Link>
          </div>
          <ul className="-mx-3 mt-2 flex flex-col">
            {board.leaders.slice(0, 5).map((l, i) => (
              <LeaderRow key={i} leader={l} />
            ))}
          </ul>
        </Tile>
      )}
    </aside>
  );
}
