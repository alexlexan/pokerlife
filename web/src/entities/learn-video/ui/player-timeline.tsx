import { useRef, useState, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import type { LearnVideoChapter } from "@/types/api";
import { cn } from "@/lib/utils";
import { clamp, filled, segments } from "../lib/timeline";
import { activeChapter, formatDuration } from "../lib/video";
import type { Player } from "../model/use-player";

type PlayerTimelineProps = { player: Player; chapters: LearnVideoChapter[] };

/** Seek bar cut at the chapters. Dragging only previews the place; the video moves on release. */
export const PlayerTimeline = ({ player: p, chapters }: PlayerTimelineProps) => {
  const t = useTranslations("learnVideos");
  const bar = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const time = dragging && hover !== null ? hover : p.time;
  const pct = (sec: number) => `${clamp((sec / p.duration) * 100, 0, 100)}%`;
  const titleAt = (sec: number) => chapters[activeChapter(chapters, sec)]?.title;
  const clock = (sec: number) => formatDuration(Math.floor(sec));

  const at = (e: PointerEvent) => {
    const box = bar.current!.getBoundingClientRect();
    return clamp((e.clientX - box.left) / box.width, 0, 1) * p.duration;
  };
  const stop = () => {
    setDragging(false);
    setHover(null);
    p.hold(false);
  };

  return (
    <div
      ref={bar}
      role="slider"
      tabIndex={0}
      aria-label={t("timeline")}
      aria-valuemin={0}
      aria-valuemax={Math.floor(p.duration)}
      aria-valuenow={Math.floor(time)}
      aria-valuetext={[t("position", { time: clock(time), total: clock(p.duration) }), titleAt(time)].filter(Boolean).join(", ")}
      className="group/bar relative h-7 cursor-pointer touch-none rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        setHover(at(e));
        p.hold(true);
      }}
      onPointerMove={(e) => (dragging || e.pointerType === "mouse") && setHover(at(e))}
      onPointerUp={(e) => {
        if (!dragging) return;
        p.moveTo(at(e));
        stop();
        p.wake();
      }}
      onPointerCancel={stop}
      onPointerLeave={() => !dragging && setHover(null)}
    >
      {segments(chapters, p.duration).map((s) => {
        const on = hover !== null && hover >= s.start && hover < s.end;
        return (
          <span
            key={s.start}
            className={cn("absolute top-1/2 h-[5px] -translate-y-1/2 overflow-hidden rounded-[3px] bg-white/30 transition-[height] md:h-1.5", on && "h-2.5 md:h-2.5")}
            style={{ left: pct(s.start), width: `calc(${pct(s.end - s.start)} - ${s.end < p.duration ? 3 : 0}px)` }}
          >
            <span className="absolute inset-y-0 left-0 bg-white/35" style={{ width: `${filled(s, p.buffered) * 100}%` }} />
            <span className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${filled(s, time) * 100}%` }} />
          </span>
        );
      })}
      <span aria-hidden className={cn("absolute top-1/2 size-4 -translate-1/2 rounded-full bg-white shadow transition-transform", dragging && "scale-125")} style={{ left: pct(time) }} />
      {hover !== null && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-full flex max-w-[70%] gap-2 rounded-[10px] bg-[#0a0910]/95 px-3 py-2 text-13 whitespace-nowrap text-white"
          style={{ left: pct(hover), transform: `translateX(-${pct(hover)})` }}
        >
          {titleAt(hover) && <b className="truncate font-semibold">{titleAt(hover)}</b>}
          <span className="tabular-nums opacity-70">{clock(hover)}</span>
        </span>
      )}
    </div>
  );
};
