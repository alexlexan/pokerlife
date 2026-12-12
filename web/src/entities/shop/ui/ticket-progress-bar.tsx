// web/src/entities/shop/ui/ticket-progress-bar.tsx — «До билета $5 ещё N» with a bar, or «Хватает на билет $5»
// (balance tile on /shop and the header points popover).
import { useFormatter, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TicketProgress } from "../lib/shop";

const BAR = { backgroundImage: "linear-gradient(90deg, var(--accent-brand), var(--live))" };

export type TicketProgressBarProps = {
  progress: TicketProgress;
  /** the box: margins, border */
  className?: string;
};

export const TicketProgressBar = ({ progress, className }: TicketProgressBarProps) => {
  const t = useTranslations("shop");
  const format = useFormatter();
  if (progress.kind === "enough")
    return <p className={cn("text-13 font-semibold text-live-text", className)}>{t("enoughForTicket", { usd: progress.usd })}</p>;
  return (
    <div className={className}>
      <div className="flex items-center justify-between text-13">
        <span className="text-muted-foreground">{t("toTicket", { usd: progress.usd })}</span>
        <b className="font-semibold">{t("toTicketLeft", { n: formatNumber(format, progress.missing) })}</b>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/9">
        <div className="h-full rounded-full" style={{ ...BAR, width: `${progress.percent}%` }} />
      </div>
    </div>
  );
};
