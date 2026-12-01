import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const MAX_BAR = 138;

/** Bars of the last 6 years; `years` = live winnings per year, ascending. */
export function EarningsChart({ years: all, locale, label }: { years: { year: number; total: number }[]; locale: string; label: string }) {
  const years = all.slice(-6);
  if (years.length === 0) return null;
  const max = Math.max(...years.map((y) => y.total), 1);
  const last = years[years.length - 1];
  const prev = years[years.length - 2];
  const growth = prev && prev.total > 0 ? Math.round(((last.total - prev.total) / prev.total) * 100) : null;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">{label}</span>
        {growth !== null && (
          <span className={cn("num text-[13px]", growth >= 0 ? "text-brand" : "text-muted-foreground")}>
            {growth >= 0 ? "+" : ""}
            {growth}%
          </span>
        )}
      </div>
      <div className="mt-5 flex h-[170px] items-end gap-2.5">
        {years.map((y, i) => {
          const isLast = i === years.length - 1;
          return (
            <div key={y.year} className="flex flex-1 flex-col items-center gap-2 text-[11px] text-muted-foreground">
              <i
                title={formatMoney(y.total, "USD", locale)}
                className={cn(
                  "block w-full rounded-t-lg rounded-b-[3px] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent-brand)_85%,#fff),color-mix(in_srgb,var(--accent-brand)_35%,transparent))]",
                  isLast && "shadow-[0_0_24px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]",
                )}
                style={{ height: Math.max(6, Math.round((y.total / max) * MAX_BAR)) }}
              />
              <span className={cn(isLast && "font-bold text-foreground")}>{y.year}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3.5 flex justify-between text-xs text-muted-foreground">
        <span>{last.year}</span>
        <b className="num text-[15px] text-foreground">{formatMoney(last.total, "USD", locale)}</b>
      </div>
    </div>
  );
}
