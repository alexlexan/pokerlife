"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { useNow } from "@/hooks/use-now";
import { countdownParts, festivalPhase } from "@/lib/derive";
import { cn } from "@/lib/utils";

/** "Day X of Y" block, the same look as the countdown (also rendered by the server for a running festival). */
export function FestivalDay({ day, total, className }: { day: number; total: number | null; className?: string }) {
  const t = useTranslations("events");
  return (
    <div className={className}>
      <div className="eyebrow mb-2 tracking-[0.1em]">{t("status.ONGOING")}</div>
      <div className="num text-[26px] leading-none md:text-[34px]">
        {total ? t("dayOf", { day, total }) : t("status.ONGOING")}
      </div>
    </div>
  );
}

/**
 * «До старта» with days : hours : minutes to `target`. The clock is the viewer's, so it renders only on the
 * client (an empty box of the same height during SSR). Once the target has passed (the page is cached and may
 * still say «Скоро»), it shows the festival's day instead of 00:00:00 — or nothing once the festival is over.
 */
export function Countdown({
  target,
  festival,
  className,
}: {
  target: string;
  festival: { startDate: string | null; endDate: string | null; timezone: string | null; totalDays: number | null };
  className?: string;
}) {
  const t = useTranslations("countdown");
  const tEvents = useTranslations("events");
  const now = useNow();

  if (now === null) return <div className={cn("h-[78px]", className)} />;

  if (now >= new Date(target).getTime()) {
    const phase = festivalPhase(festival, now);
    if (!phase || phase.kind === "in") return null;
    return <FestivalDay day={phase.kind === "running" ? phase.day : 1} total={festival.totalDays} className={className} />;
  }

  const { days, hours, minutes } = countdownParts(target, now);
  const parts: [number, string][] = [
    [days, t("days")],
    [hours, t("hours")],
    [minutes, t("minutes")],
  ];

  return (
    <div className={className}>
      <div className="eyebrow mb-2 tracking-[0.1em]">{tEvents("startsIn")}</div>
      <div className="flex items-end gap-2.5 md:gap-3.5">
        {parts.map(([value, label], i) => (
          <Fragment key={label}>
            {i > 0 && <span className="num pb-4 text-2xl text-muted-foreground/50">:</span>}
            <div>
              <div className="num text-[26px] leading-none md:text-[34px]">{String(value).padStart(2, "0")}</div>
              <div className="mt-1 text-xs-plus text-muted-foreground">{label}</div>
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
