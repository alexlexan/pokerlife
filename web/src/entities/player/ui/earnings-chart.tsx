import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { lastYearGrowth, type YearTotal } from "../lib/growth";

const MAX_BAR = 138;
const YEARS_SHOWN = 6;

type EarningsChartProps = {
  /** Live winnings per year, ascending. */
  years: YearTotal[];
  locale: string;
  label: string;
};

/** Bars of the last 6 years with the last year's growth and total. */
export const EarningsChart = ({ years: all, locale, label }: EarningsChartProps) => {
  const years = all.slice(-YEARS_SHOWN);
  const last = years.at(-1);
  if (!last) return null;
  const max = Math.max(...years.map((y) => y.total), 1);
  const growth = lastYearGrowth(years);

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">{label}</span>
        {growth !== null && (
          <span className={cn("num text-13", growth >= 0 ? "text-brand" : "text-muted-foreground")}>
            {growth >= 0 ? "+" : ""}
            {growth}%
          </span>
        )}
      </div>
      <div className="mt-5 flex h-[170px] items-end gap-2.5">
        {years.map((y) => {
          const isLast = y === last;
          return (
            <div key={y.year} className="flex flex-1 flex-col items-center gap-2 text-xs-plus text-muted-foreground">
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
        <b className="num text-15 text-foreground">{formatMoney(last.total, "USD", locale)}</b>
      </div>
    </div>
  );
};
