"use client";

import { Coins } from "lucide-react";
import { useSession } from "next-auth/react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCheckin, useMyPoints } from "@/hooks/use-points";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Header chip: balance (links to /predictions) + «+10 check-in» while today's check-in is open. Nothing for guests. */
export function PointsChip({ className }: { className?: string }) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const { data: session } = useSession();
  const { data } = useMyPoints();
  const checkin = useCheckin();
  if (!session || !data) return null;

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
