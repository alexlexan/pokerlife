"use client";
// web/src/widgets/points-chip/ui/points-popover.tsx — the card under the header chip (design Chd2C9loUs):
// balance + daily bonus, how to earn, what to spend on (prices from GET /shop), progress to a ticket, shop + history.
import { CalendarCheck, Medal, Sparkles, Target, Ticket } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PopoverTitle } from "@/components/ui/popover";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Coin } from "@/entities/points";
import { cosmeticsFrom, TicketProgressBar, ticketProgress, ticketsFrom, useShop } from "@/entities/shop";
import { PopoverRow } from "./popover-row";

export type PointsPopoverBodyProps = {
  points: number;
  checkinAvailable: boolean;
  onCheckin: () => void;
  pending: boolean;
  /** closes the popover: every link calls it */
  onNavigate: () => void;
};

export const PointsPopoverBody = ({ points, checkinAvailable, onCheckin, pending, onNavigate }: PointsPopoverBodyProps) => {
  const t = useTranslations("shop");
  const tp = useTranslations("predictions");
  const format = useFormatter();
  const { data: shop } = useShop();
  const items = shop?.items ?? [];
  const from = (n: number | null) => (n == null ? null : t("popover.from", { n: formatNumber(format, n) }));
  const progress = shop ? ticketProgress(items, points) : null;

  return (
    <div className="flex flex-col">
      <PopoverTitle className="eyebrow font-sans">{t("popover.title")}</PopoverTitle>
      <div className="mt-2 flex items-center gap-3">
        <Coin className="size-6 border-[3px]" />
        <span className="num flex-1 text-[40px] leading-none">{formatNumber(format, points)}</span>
        {checkinAvailable ? (
          <button
            type="button"
            disabled={pending}
            onClick={onCheckin}
            className={cn(pill({ tone: "solid", size: "sm" }), "disabled:opacity-60")}
          >
            {tp("checkin")}
          </button>
        ) : (
          <span className="text-xs text-muted-foreground">{t("popover.dailyDone")}</span>
        )}
      </div>
      <p className="mt-3 text-13 leading-relaxed text-muted-foreground">{t("popover.note")}</p>

      <h3 className="mt-5 font-display text-base font-bold">{t("popover.earn")}</h3>
      <div className="mt-2.5 flex flex-col gap-2">
        <PopoverRow icon={CalendarCheck} tone="earn" title={t("earn.daily")} sub={t("popover.dailySub")} value="+10" />
        <PopoverRow
          icon={Target}
          tone="earn"
          title={t("earn.predict")}
          sub={t("popover.predictSub")}
          value={t("earn.pool")}
          href="/predictions"
          onNavigate={onNavigate}
        />
        <PopoverRow
          icon={Medal}
          tone="earn"
          title={t("popover.achievements")}
          sub={t("popover.achievementsSub")}
          value={t("popover.achievementsValue")}
          href="/achievements"
          onNavigate={onNavigate}
        />
      </div>

      <h3 className="mt-5 font-display text-base font-bold">{t("popover.spend")}</h3>
      <div className="mt-2.5 flex flex-col gap-2">
        <PopoverRow
          icon={Ticket}
          tone="spend"
          title={t("popover.tickets")}
          sub={t("popover.ticketsSub")}
          value={from(ticketsFrom(items))}
          href="/shop#shop-tourney"
          onNavigate={onNavigate}
        />
        <PopoverRow
          icon={Sparkles}
          tone="spend"
          title={t("popover.cosmetics")}
          sub={t("popover.cosmeticsSub")}
          value={from(cosmeticsFrom(items))}
          href="/shop/profile"
          onNavigate={onNavigate}
        />
      </div>

      {progress && (
        <TicketProgressBar
          progress={progress}
          className="mt-4 rounded-[14px] border border-dashed border-ink/18 px-3.5 py-3"
        />
      )}

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Link href="/shop" onClick={onNavigate} className={pill({ tone: "solid", size: "md" })}>
          {t("popover.toShop")}
        </Link>
        <Link href="/me/predictions" onClick={onNavigate} className={pill({ tone: "ghost", size: "md" })}>
          {t("popover.history")}
        </Link>
      </div>
    </div>
  );
};
