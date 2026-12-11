import { useFormatter } from "next-intl";
import type { PlayerResult } from "@/types/api";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type ResultRowProps = {
  result: PlayerResult;
  locale: string;
};

type PlaceProps = {
  position: number | null;
};

/** Finishing place in a pill; the podium (1–3) glows. */
const Place = ({ position }: PlaceProps) => (
  <span
    className={cn(
      "num grid h-7 min-w-[34px] place-items-center rounded-full px-2 text-13",
      position != null && position <= 3
        ? "bg-brand text-brand-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]"
        : "bg-surface-2",
    )}
  >
    {position ?? "—"}
  </span>
);

/** One cash in the results table: place, tournament (and series), date, prize. Mobile and desktop layouts. */
export const ResultRow = ({ result, locale }: ResultRowProps) => {
  const format = useFormatter();
  const date = result.date
    ? formatDate(format, result.date, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).replace(" г.", "")
    : "—";
  const prize = result.prize != null ? formatMoney(result.prize, result.currency ?? "USD", locale) : "—";
  const name = result.tournamentName ?? result.seriesName ?? "—";

  return (
    <div className="border-b border-ink/7 last:border-b-0">
      {/* mobile */}
      <div className="grid grid-cols-[34px_1fr_auto] items-center gap-3 px-4 py-3 md:hidden">
        <Place position={result.position} />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{name}</div>
          <div className="text-xs text-muted-foreground">{date}</div>
        </div>
        <span className="num text-sm">{prize}</span>
      </div>
      {/* desktop */}
      <div className="hidden grid-cols-[120px_1fr_70px_140px] items-center gap-4 px-5 py-3.5 md:grid">
        <span className="text-13 text-muted-foreground">{date}</span>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{name}</div>
          {result.seriesName && result.tournamentName && (
            <div className="truncate text-xs text-muted-foreground">{result.seriesName}</div>
          )}
        </div>
        <span className="justify-self-center">
          <Place position={result.position} />
        </span>
        <span className="num justify-self-end text-15">{prize}</span>
      </div>
    </div>
  );
};
