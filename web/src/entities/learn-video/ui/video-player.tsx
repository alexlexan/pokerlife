"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useIsDesktop } from "@/shared/lib";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { LearnVideoDetail } from "@/types/api";
import { activeChapter, formatDuration, parseStart, qualities, startQuality, type Quality } from "../lib/video";

type VideoPlayerProps = { video: Pick<LearnVideoDetail, "title" | "url1080" | "url720" | "posterUrl" | "durationSec" | "chapters">; children?: React.ReactNode };
type Pending = { time: number; rate: number };

/** Native player + quality switch + chapters. Nothing but the poster loads before the first play (or ?t=). */
export const VideoPlayer = ({ video, children }: VideoPlayerProps) => {
  const t = useTranslations("learnVideos");
  const ref = useRef<HTMLVideoElement>(null);
  const pending = useRef<Pending | null>(null);
  const desktop = useIsDesktop();
  const list = qualities(video);
  // null until the first play: then it is fixed, so turning a phone never swaps the file mid-video
  const [chosen, setChosen] = useState<Quality["name"] | null>(null);
  const [chapter, setChapter] = useState(-1);
  const [failed, setFailed] = useState(false);
  const quality = chosen ?? startQuality(list, desktop);
  const src = list.find((q) => q.name === quality)!.url;

  const play = (v: HTMLVideoElement) => void v.play().catch(() => {}); // refused autoplay or a failed load (onError shows it)

  useEffect(() => {
    const v = ref.current;
    const start = parseStart(window.location.search, video.durationSec);
    if (!v || start === null) return;
    pending.current = { time: start, rate: 1 };
    v.preload = "metadata";
    v.load();
  }, [video.durationSec]);

  const seek = (time: number) => {
    const v = ref.current;
    if (!v) return;
    if (v.readyState >= HTMLMediaElement.HAVE_METADATA) v.currentTime = time;
    else pending.current = { time, rate: v.playbackRate };
    play(v);
  };

  const switchTo = (name: Quality["name"]) => {
    const v = ref.current;
    if (!v || name === quality) return;
    const started = v.currentTime > 0 || !v.paused;
    if (started) pending.current = { time: v.currentTime, rate: v.playbackRate };
    const resume = !v.paused;
    if (started) v.preload = "metadata";
    setChosen(name);
    // after React has put the new src on the element
    if (resume) requestAnimationFrame(() => play(v));
  };

  const retry = () => {
    const v = ref.current;
    if (!v) return;
    pending.current ??= { time: v.currentTime, rate: v.playbackRate };
    setFailed(false);
    v.load();
    play(v);
  };

  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-tile border border-ink/9 bg-black">
        <video
          ref={ref}
          src={src}
          poster={video.posterUrl}
          aria-label={video.title}
          controls
          playsInline
          preload="none"
          className="size-full"
          onPlay={() => setChosen((c) => c ?? quality)}
          onLoadedMetadata={(e) => {
            const p = pending.current;
            pending.current = null;
            if (!p) return;
            e.currentTarget.currentTime = p.time;
            e.currentTarget.playbackRate = p.rate;
          }}
          onTimeUpdate={(e) => setChapter(activeChapter(video.chapters, e.currentTarget.currentTime))}
          onError={() => setFailed(true)}
        />
        {failed && (
          <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-black/85 p-4 text-center text-white">
            <p className="text-sm">{t("error")}</p>
            <button type="button" onClick={retry} className={cn("h-10 cursor-pointer rounded-full bg-white px-5 text-sm font-semibold text-black", FOCUS_RING)}>
              {t("retry")}
            </button>
          </div>
        )}
      </div>

      {list.length > 1 && (
        <div role="group" aria-label={t("quality")} className="mt-3 flex items-center justify-end gap-2 text-13">
          <span className="text-muted-foreground">{t("quality")}</span>
          {list.map((q) => (
            <button
              key={q.name}
              type="button"
              aria-pressed={q.name === quality}
              onClick={() => switchTo(q.name)}
              className={cn("h-8 cursor-pointer rounded-full px-3 font-semibold", q.name === quality ? "bg-ink text-ground" : "bg-surface-2 text-muted-foreground hover:text-foreground", FOCUS_RING)}
            >
              {q.name}p
            </button>
          ))}
        </div>
      )}

      {children}

      {video.chapters.length > 0 && (
        <section className="mt-6">
          <h2 className="text-xl md:text-[22px]">{t("chapters")}</h2>
          <ol className="mt-3 flex flex-col gap-1">
            {video.chapters.map((c, i) => (
              <li key={c.t}>
                <button
                  type="button"
                  aria-current={i === chapter ? "true" : undefined}
                  onClick={() => seek(c.t)}
                  className={cn("flex w-full cursor-pointer items-baseline gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2", i === chapter && "bg-surface-2 font-semibold", FOCUS_RING)}
                >
                  <span className="num w-14 shrink-0 text-brand-text">{formatDuration(c.t)}</span>
                  {c.title}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
};
