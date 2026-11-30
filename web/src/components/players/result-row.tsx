import type { PlayerResult } from "@/types/api";
import { formatMoney } from "@/lib/derive";
import { cn } from "@/lib/utils";

export function ResultRow({ result, locale }: { result: PlayerResult; locale: string }) {
  const date = result.date
    ? new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
        .format(new Date(result.date))
        .replace(" г.", "")
    : "—";
  const top = result.position != null && result.position <= 3;
  const place = (
    <span
      className={cn(
        "num grid h-7 min-w-[34px] place-items-center rounded-full px-2 text-[13px]",
        top
          ? "bg-brand text-brand-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]"
          : "bg-surface-2",
      )}
    >
      {result.position ?? "—"}
    </span>
  );
  const prize = result.prize != null ? formatMoney(result.prize, result.currency ?? "USD", locale) : "—";
  const name = result.tournamentName ?? result.seriesName ?? "—";

  return (
    <div className="border-b border-ink/7 last:border-b-0">
      {/* mobile */}
      <div className="grid grid-cols-[34px_1fr_auto] items-center gap-3 px-4 py-3 md:hidden">
        {place}
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{name}</div>
          <div className="text-xs text-muted-foreground">{date}</div>
        </div>
        <span className="num text-sm">{prize}</span>
      </div>
      {/* desktop */}
      <div className="hidden grid-cols-[120px_1fr_70px_140px] items-center gap-4 px-5 py-3.5 md:grid">
        <span className="text-[13px] text-muted-foreground">{date}</span>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{name}</div>
          {result.seriesName && result.tournamentName && (
            <div className="truncate text-xs text-muted-foreground">{result.seriesName}</div>
          )}
        </div>
        <span className="justify-self-center">{place}</span>
        <span className="num justify-self-end text-[15px]">{prize}</span>
      </div>
    </div>
  );
}
