"use client";

import { Coins } from "lucide-react";
import { useSession } from "next-auth/react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useMyPoints } from "@/entities/points";
import { useCheckin } from "@/features/daily-checkin";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * Header chip: balance (links to /predictions) + «Забрать +10» while today's daily bonus is open. Nothing for guests.
 * `compact` (header md–lg, where space is tight): only the bonus button, and only while it is open — «+10» next to
 * the tablet nav; on phones the full chip is in the ☰ menu (mobile-menu.tsx).
 */
export function PointsChip({ className, compact = false }: { className?: string; compact?: boolean }) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const { data: session } = useSession();
  const { data } = useMyPoints();
  const checkin = useCheckin();
  if (!session || !data) return null;

  if (compact) {
    if (!data.checkinAvailable) return null;
    return (
      <button
        type="button"
        aria-label={t("checkin")}
        disabled={checkin.isPending}
        onClick={() => checkin.mutate()}
        className={cn(
          "h-[34px] shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-brand px-3 text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-88 disabled:opacity-60",
          FOCUS_RING,
          className,
        )}
      >
        <span aria-hidden className="sm:hidden md:inline">+10</span>
        <span aria-hidden className="hidden sm:inline md:hidden">{t("checkin")}</span>
      </button>
    );
  }

  return (
    <div className={cn("flex h-9 items-center gap-1 rounded-full border border-ink/9 bg-surface pl-2.5 pr-1", className)}>
      <Link href="/predictions" className={cn("flex items-center gap-1.5 rounded-full pr-1.5 text-sm", FOCUS_RING)}>
        <Coins className="size-4 text-live" />
        <span className="num">{formatNumber(format, data.points)}</span>
      </Link>
      {data.checkinAvailable && (
        <button
          type="button"
          disabled={checkin.isPending}
          onClick={() => checkin.mutate()}
          className={cn(
            "h-7 cursor-pointer rounded-full bg-brand px-2.5 text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-88 disabled:opacity-60",
            FOCUS_RING,
          )}
        >
          {t("checkin")}
        </button>
      )}
    </div>
  );
}
