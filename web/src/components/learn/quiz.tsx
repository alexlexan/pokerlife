// Doop QuizProgress (c1apm2ouil): «Раздача N из 10», a segmented bar (right / wrong / current / to do) and the
// countdown pill. `seconds` null = no countdown running (after the reveal) — the pill shows «—».
import { cn } from "@/lib/utils";

export type QuizSegment = "ok" | "no" | "cur" | "todo";

export function QuizProgress({
  label,
  segments,
  seconds,
  secondsLabel,
}: {
  label: string;
  segments: QuizSegment[];
  seconds: number | null;
  /** Accessible text of the countdown («Осталось 11 с»). */
  secondsLabel?: string;
}) {
  return (
    <div className="flex items-center gap-3 text-ink md:gap-[18px]">
      <span className="text-xs font-semibold whitespace-nowrap md:text-13">{label}</span>
      <div className="flex flex-1 gap-1" aria-hidden>
        {segments.map((s, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-[3px] bg-surface-2",
              s === "ok" && "bg-brand",
              s === "no" && "bg-destructive",
              s === "cur" && "bg-ink",
            )}
          />
        ))}
      </div>
      <span
        role="timer"
        aria-label={seconds !== null ? secondsLabel : undefined}
        className="inline-flex h-8 flex-none items-center gap-1.5 rounded-full bg-surface-2 px-3 tabular-nums"
      >
        <i aria-hidden className={cn("size-2 rounded-full bg-live", seconds !== null && seconds <= 5 && "animate-pulse")} />
        <b className="min-w-[2ch] text-center text-sm font-bold">{seconds ?? "—"}</b>
      </span>
    </div>
  );
}
