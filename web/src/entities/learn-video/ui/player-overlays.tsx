import { PlayIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { formatDuration } from "../lib/video";
import type { Player } from "../model/use-player";
import { PLAYER_RING } from "./player-button";

const PILL = "rounded-full bg-black/70 px-4 text-sm font-semibold text-white";
type PlayerStartProps = { player: Player; linked: number | null; remembered: number | null };

/** Before the first play: the whole poster is the button. Opens at `?t=`, else where the viewer stopped. */
export const PlayerStart = ({ player: p, linked, remembered }: PlayerStartProps) => {
  const t = useTranslations("learnVideos");
  const from = linked ?? remembered;
  const label = from === null ? null : t(linked === null ? "continueFrom" : "watchFrom", { time: formatDuration(from) });
  return (
    <>
      <button type="button" aria-label={label ?? t("play")} onClick={() => p.start(from ?? 0)} className={cn("group absolute inset-0 grid cursor-pointer place-content-center justify-items-center gap-3 rounded-[inherit]", PLAYER_RING)}>
        <span className="grid size-16 place-items-center rounded-full bg-brand text-brand-foreground transition-transform group-hover:scale-105 md:size-20">
          <PlayIcon className="ml-1 size-8 fill-current md:size-9" strokeWidth={0} />
        </span>
        {label && <span className={cn(PILL, "tabular-nums py-2")}>{label}</span>}
      </button>
      {!!from && (
        <button type="button" onClick={() => p.start(0)} className={cn(PILL, "absolute bottom-3 left-3 h-10 cursor-pointer hover:bg-black/90", PLAYER_RING)}>
          {t("fromStart")}
        </button>
      )}
      <span className="tabular-nums pointer-events-none absolute right-3 bottom-3 rounded-md bg-black/70 px-2 py-1 text-xs font-semibold text-white">{formatDuration(p.duration)}</span>
    </>
  );
};

type PlayerNoticeProps = { player: Player };

/** Loading spinner and the "+10" mark after a seek. */
export const PlayerNotice = ({ player: p }: PlayerNoticeProps) => (
  <div aria-hidden className="pointer-events-none absolute inset-0">
    {p.waiting && <span className="absolute top-1/2 left-1/2 -mt-6 -ml-6 size-12 animate-spin rounded-full border-4 border-white/25 border-t-white max-md:-mt-9" />}
    {p.flash && (
      <span key={p.flash.n} className={cn(PILL, "tabular-nums absolute top-[18%] -translate-x-1/2 animate-in py-2 duration-150 fade-in-0 zoom-in-90", p.flash.by < 0 ? "left-1/4" : "left-3/4")}>
        {p.flash.by > 0 ? "+" : "−"}{Math.abs(p.flash.by)}
      </span>
    )}
  </div>
);

/** The file didn't load. */
export const PlayerError = ({ player: p }: PlayerNoticeProps) => {
  const t = useTranslations("learnVideos");
  return (
    <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-black/85 p-4 text-center text-white">
      <p className="text-sm">{t("error")}</p>
      <button type="button" onClick={p.retry} className={cn("h-10 cursor-pointer rounded-full bg-white px-5 text-sm font-semibold text-black", PLAYER_RING)}>
        {t("retry")}
      </button>
    </div>
  );
};
