"use client";
// web/src/widgets/points-chip/ui/points-chip.tsx — the points chip of the header (and of the ☰ menu on phones).
import { useRef, useState } from "react";
import { Coins } from "lucide-react";
import { useSession } from "next-auth/react";
import { useFormatter, useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useMyPoints } from "@/entities/points";
import { useCheckin } from "@/features/daily-checkin";
import { PointsPopoverBody } from "./points-popover";

const CHECKIN = "cursor-pointer rounded-full bg-brand text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-88 disabled:opacity-60";

export type PointsChipProps = { className?: string; compact?: boolean };

/**
 * Balance (opens the points popover, design Chd2C9loUs) + «Забрать +10» while today's daily bonus is open. Nothing for
 * guests. `compact` (header md–lg, where space is tight): only the bonus button, and only while it is open — «+10» next
 * to the tablet nav; on phones the full chip is in the ☰ menu (mobile-menu.tsx).
 */
export const PointsChip = ({ className, compact = false }: PointsChipProps) => {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const { data: session } = useSession();
  const { data } = useMyPoints();
  const checkin = useCheckin();
  const [open, setOpen] = useState(false);
  const chipRef = useRef<HTMLDivElement>(null);
  const checkinRef = useRef<HTMLButtonElement>(null);
  if (!session || !data) return null;

  if (compact) {
    if (!data.checkinAvailable) return null;
    return (
      <button
        type="button"
        aria-label={t("checkin")}
        disabled={checkin.isPending}
        onClick={() => checkin.mutate()}
        className={cn("h-[34px] shrink-0 whitespace-nowrap px-3", CHECKIN, FOCUS_RING, className)}
      >
        <span aria-hidden className="sm:hidden md:inline">+10</span>
        <span aria-hidden className="hidden sm:inline md:hidden">{t("checkin")}</span>
      </button>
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
      <div ref={chipRef} className={cn("flex h-9 items-center gap-1 rounded-full border border-ink/9 bg-surface pl-2.5 pr-1", className)}>
        <PopoverTrigger
          render={<button type="button" />}
          className={cn("flex cursor-pointer items-center gap-1.5 rounded-full pr-1.5 text-sm", FOCUS_RING)}
        >
          <Coins aria-hidden className="size-4 text-live" />
          <span className="num">{formatNumber(format, data.points)}</span>
        </PopoverTrigger>
        {data.checkinAvailable && (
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
            {t("checkin")}
          </button>
        )}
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
