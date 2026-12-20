"use client";
// web/src/widgets/points-chip/ui/points-chip.tsx — the points chip of the header (and of the ☰ menu on phones).
import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useFormatter, useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { Coin, useMyPoints } from "@/entities/points";
import { useCheckin } from "@/features/daily-checkin";
import { CHECKIN, chipClass as chipClassFor } from "./chip-styles";
import { GuestPointsChip } from "./guest-points-chip";
import { PointsPopoverBody } from "./points-popover";

export type PointsChipProps = {
  className?: string;
  compact?: boolean;
  /** false (☰ menu): the plain balance, no popover — the menu has its own «В магазин» row */
  popover?: boolean;
};

/**
 * Balance (opens the points popover, design Chd2C9loUs) + «Забрать +10» while today's daily bonus is open. A guest gets
 * GuestPointsChip (coin → guest popover, «Забрать +15» → sign-in); nothing while the session loads. `compact` (header md–lg, where space is tight): the same chip, the bonus button just says «+10»; on phones the chip is in the ☰ menu (mobile-menu.tsx) with `popover={false}`.
 */
export const PointsChip = ({ className, compact = false, popover = true }: PointsChipProps) => {
  const t = useTranslations("predictions");
  const tShop = useTranslations("shop.popover");
  const format = useFormatter();
  const { data: session, status } = useSession();
  const { data } = useMyPoints();
  const checkin = useCheckin();
  const [open, setOpen] = useState(false);
  const chipRef = useRef<HTMLDivElement>(null);
  // the balance went up (a bonus, an achievement): the chip glows once (design Tg51hCVTgE note 1). Restarted through
  // the Web Animations API: remounting the chip would drop focus and the open popover.
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (data === undefined) return;
    const rose = prev.current !== null && data.points > prev.current;
    prev.current = data.points;
    if (!rose || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    chipRef.current?.animate(
      [
        { boxShadow: "0 0 0 0 var(--color-live)" },
        { boxShadow: "0 0 0 3px var(--color-live)", offset: 0.35 },
        { boxShadow: "0 0 0 0 transparent" },
      ],
      { duration: 1200, easing: "ease-out" },
    );
  }, [data]);
  const checkinRef = useRef<HTMLButtonElement>(null);
  if (status === "unauthenticated") return <GuestPointsChip className={className} compact={compact} popover={popover} />;
  if (!session || !data) return null;

  const balance = formatNumber(format, data.points);
  const claim = data.checkinAvailable && (
    <button
      ref={checkinRef}
      type="button"
      disabled={checkin.isPending}
      onClick={(e) => {
        e.stopPropagation();
        checkin.mutate();
      }}
      className={cn("h-7 px-2.5", CHECKIN, FOCUS_RING)}
    >
      {compact ? "+10" : t("checkin")}
    </button>
  );
  const chipClass = chipClassFor(className);

  if (!popover) {
    return (
      <div ref={chipRef} className={chipClass}>
        <span className="flex items-center gap-1.5 pr-1.5 text-sm">
          <Coin />
          <span className="sr-only">{tShop("chipLabel", { n: balance })}</span>
          <span aria-hidden className="num">{balance}</span>
        </span>
        {claim}
      </div>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        // «Забрать +10» on the chip sits outside the popover: pressing it must not close an open popover
        const target = details.event?.target;
        if (!next && details.reason === "outside-press" && target instanceof Node && checkinRef.current?.contains(target)) return;
        setOpen(next);
      }}
    >
      <div ref={chipRef} className={chipClass}>
        <PopoverTrigger
          render={<button type="button" />}
          aria-label={tShop("chipLabel", { n: balance })}
          className={cn("flex cursor-pointer items-center gap-1.5 rounded-full pr-1.5 text-sm", FOCUS_RING)}
        >
          <Coin />
          <span className="num">{balance}</span>
        </PopoverTrigger>
        {claim}
      </div>
      <PopoverContent anchor={chipRef}>
        <PointsPopoverBody
          points={data.points}
          checkinAvailable={data.checkinAvailable}
          onCheckin={() => checkin.mutate()}
          pending={checkin.isPending}
          onNavigate={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
};
