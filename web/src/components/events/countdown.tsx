"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { useNow } from "@/hooks/use-now";
import { countdownParts } from "@/lib/derive";
import { cn } from "@/lib/utils";

export function Countdown({ target, className }: { target: string; className?: string }) {
  const t = useTranslations("countdown");
  const now = useNow();

  // Rendered only on the client to avoid hydration mismatch.
  if (now === null) return <div className={cn("h-[52px]", className)} />;

  const { days, hours, minutes } = countdownParts(target, now);
  const parts: [number, string][] = [
    [days, t("days")],
    [hours, t("hours")],
    [minutes, t("minutes")],
  ];

  return (
    <div className={cn("flex items-end gap-2.5 md:gap-3.5", className)}>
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
  );
}
