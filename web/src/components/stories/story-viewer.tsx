"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createLocalStore } from "@/lib/local-store";
import { RemoteImage } from "@/components/ui/remote-image";
import { ChevronLeft, ChevronRight, Spade, Volume2, VolumeX, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { formatDate } from "@/lib/format";
import type { StoryGroup } from "@/lib/stories";
import { cn } from "@/lib/utils";
import { segmentedRing } from "./story-group-bubble";
import { useStoryLabels } from "./use-story-labels";

/** Where the last story was left mid-way: reopening it continues from there instead of from 0:00. */
const resumeStore = createLocalStore<{ id: string; time: number } | null>("pl:story-resume", null);

const fmt = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Viewer for Telegram video notes («кружки»): round 1:1 video with a progress ring,
 * bars for the stories of the current day-group, auto-advance across groups.
 */
export function StoryViewer({
  groups,
  startGroup,
  onSeen,
  onClose,
}: {
  groups: StoryGroup[];
  startGroup: number;
  onSeen: (id: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("stories");
  const format = useFormatter();
  const { nameOf, dayOf } = useStoryLabels();
  const startStory = groups[startGroup]?.resumeAt ?? 0;
  const [pos, setPos] = useState({ g: startGroup, s: startStory });
  const [progress, setProgress] = useState({ time: 0, duration: groups[startGroup]?.stories[startStory]?.duration ?? 0 });
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  /** stories finished or skipped forward in this session: nothing to resume in them */
  const doneRef = useRef(new Set<string>());

  const group = groups[pos.g];
  const story = group?.stories[pos.s];

  // Moving to another story resets its progress in the same update.
  const goTo = useCallback((g: number, s: number) => {
    setPos({ g, s });
    setProgress({ time: 0, duration: groups[g].stories[s].duration ?? 0 });
  }, [groups]);

  // A story counts as watched once it ended or the viewer moved past it — not when it starts: closing mid-way
  // brings the viewer back to it next time (resumeAt + resumeStore).
  const next = useCallback(() => {
    const { g, s } = pos;
    const id = groups[g].stories[s].id;
    onSeen(id);
    doneRef.current.add(id);
    if (resumeStore.read()?.id === id) resumeStore.write(null);
    if (s < groups[g].stories.length - 1) goTo(g, s + 1);
    else if (g < groups.length - 1) goTo(g + 1, groups[g + 1].resumeAt);
    else onClose();
  }, [pos, groups, goTo, onClose, onSeen]);

  const prev = useCallback(() => {
    const { g, s } = pos;
    if (s > 0) goTo(g, s - 1);
    else if (g > 0) goTo(g - 1, 0);
  }, [pos, goTo]);

  const togglePause = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }, []);

  // New story: play (fall back to muted if the browser blocks sound).
  useEffect(() => {
    if (!story) return;
    const v = videoRef.current;
    v?.play().catch(() => {
      setMuted(true);
      if (v) {
        v.muted = true;
        v.play().catch(() => {});
      }
    });
  }, [story]);

  // Leaving a story mid-way (closing, switching group) remembers the spot.
  useEffect(() => {
    const v = videoRef.current;
    const id = story?.id;
    const done = doneRef.current;
    return () => {
      if (!v || !id || v.ended || done.has(id)) return;
      if (v.currentTime > 1 && (!v.duration || v.currentTime < v.duration - 1)) resumeStore.write({ id, time: v.currentTime });
    };
  }, [story]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " ") {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, next, prev, togglePause]);

  if (!group || !story) return null;

  const ratio = progress.duration > 0 ? Math.min(1, progress.time / progress.duration) : 0;
  const name = nameOf(group);
  const time = formatDate(format, story.date, { hour: "2-digit", minute: "2-digit" });
  const prevGroup = groups[pos.g - 1];
  const nextGroup = groups[pos.g + 1];

  return (
    <div role="dialog" aria-modal aria-label={name} className="fixed inset-0 z-[70] overflow-hidden bg-[#07060b] text-white">
      {/* Atmosphere: the same video, blurred */}
      <video
        aria-hidden
        key={`bg-${story.id}`}
        src={story.s3Url}
        muted
        playsInline
        autoPlay
        loop
        className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-3xl brightness-[.4] saturate-150"
      />
      <div className="absolute inset-0 bg-[radial-gradient(600px_460px_at_50%_48%,color-mix(in_srgb,var(--accent-brand)_14%,transparent),transparent_70%)]" />

      <div className="absolute left-8 top-6 hidden items-center gap-2 font-display text-xl font-bold tracking-[-0.03em] md:flex">
        <Spade className="size-5 fill-brand text-brand" /> PokerLife
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("close")}
        className="absolute right-5 top-5 z-20 grid size-10 cursor-pointer place-items-center rounded-full hover:bg-white/10 md:right-8"
      >
        <X className="size-6" />
      </button>

      <div className="relative flex h-full items-center justify-center gap-9">
        {prevGroup && (
          <SideGroup group={prevGroup} name={nameOf(prevGroup)} day={dayOf(prevGroup)} onClick={() => goTo(pos.g - 1, prevGroup.resumeAt)} />
        )}
        <NavButton label={t("prev")} onClick={prev} disabled={pos.g === 0 && pos.s === 0}>
          <ChevronLeft className="size-5" />
        </NavButton>

        <div className="relative flex h-full w-full max-w-[480px] flex-col items-center px-5 pb-6 pt-4 md:h-[760px] md:max-h-[94vh]">
          {/* Bars: stories of this day-group */}
          <div className="flex w-full gap-1">
            {group.stories.map((s, i) => (
              <i key={s.id} className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-white"
                  style={{ width: `${i < pos.s ? 100 : i === pos.s ? ratio * 100 : 0}%` }}
                />
              </i>
            ))}
          </div>

          <header className="mt-3.5 flex items-center gap-2.5 self-stretch pr-10 md:pr-0">
            <span className="relative size-9 shrink-0 overflow-hidden rounded-full bg-white/10 shadow-[0_0_0_2px_var(--accent-brand)]">
              {group.player?.photoUrl && (
                <RemoteImage src={group.player.photoUrl} alt={name} fill sizes="36px" className="object-cover" />
              )}
            </span>
            <div className="leading-tight">
              <b className="block text-sm font-semibold">{name}</b>
              <span className="text-xs text-white/70">
                {dayOf(group)} · {time}
              </span>
            </div>
          </header>

          {/* Round video note */}
          <div className="relative my-auto aspect-square w-[min(calc(100%-24px),440px)] shrink-0">
            <svg aria-hidden viewBox="0 0 100 100" className="absolute -inset-2.5 size-[calc(100%+20px)] -rotate-90 overflow-visible">
              <circle cx="50" cy="50" r="49" fill="none" stroke="rgb(255 255 255 / .18)" strokeWidth="1.2" />
              <circle
                cx="50"
                cy="50"
                r="49"
                fill="none"
                stroke="var(--accent-brand)"
                strokeWidth="1.2"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={`${ratio * 100} 100`}
                className="drop-shadow-[0_0_4px_var(--accent-brand)]"
              />
            </svg>
            <video
              ref={videoRef}
              key={story.id}
              src={story.s3Url}
              autoPlay
              playsInline
              muted={muted}
              onTimeUpdate={(e) =>
                setProgress({ time: e.currentTarget.currentTime, duration: e.currentTarget.duration || story.duration || 0 })
              }
              onLoadedMetadata={(e) => {
                const saved = resumeStore.read();
                const v = e.currentTarget;
                if (saved?.id === story.id && saved.time < (v.duration || Infinity) - 1) v.currentTime = saved.time;
              }}
              onPlay={() => setPaused(false)}
              onPause={() => setPaused(true)}
              onEnded={next}
              className="absolute inset-0 size-full rounded-full object-cover shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)]"
            />
            {/* Tap zones: left third = back, the rest = pause / forward (mobile-first) */}
            <button type="button" aria-label={t("prev")} onClick={prev} className="absolute inset-y-0 left-0 w-1/3 cursor-pointer rounded-l-full" />
            <button type="button" aria-label={paused ? t("play") : t("pause")} onClick={togglePause} className="absolute inset-y-0 left-1/3 w-1/3 cursor-pointer" />
            <button type="button" aria-label={t("next")} onClick={next} className="absolute inset-y-0 right-0 w-1/3 cursor-pointer rounded-r-full" />
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? t("unmute") : t("mute")}
              className="glass absolute bottom-[8%] right-[8%] grid size-10 cursor-pointer place-items-center rounded-full"
            >
              {muted ? <VolumeX className="size-[18px]" /> : <Volume2 className="size-[18px]" />}
            </button>
          </div>

          <div className="num mb-4 mt-4 text-13 text-white/75">
            {fmt(progress.time)} / {fmt(progress.duration)}
          </div>

        </div>

        <NavButton label={t("next")} onClick={next}>
          <ChevronRight className="size-5" />
        </NavButton>
        {nextGroup && (
          <SideGroup group={nextGroup} name={nameOf(nextGroup)} day={dayOf(nextGroup)} onClick={() => goTo(pos.g + 1, nextGroup.resumeAt)} />
        )}
      </div>
    </div>
  );
}

function NavButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="hidden size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white/12 transition-colors hover:bg-white/20 disabled:opacity-30 md:grid"
    >
      {children}
    </button>
  );
}

function SideGroup({ group, name, day, onClick }: { group: StoryGroup; name: string; day: string; onClick: () => void }) {
  const photo = group.player?.photoUrl;
  return (
    <button
      type="button"
      onClick={onClick}
      className="hidden w-[150px] shrink-0 cursor-pointer flex-col items-center gap-2.5 opacity-50 transition-opacity hover:opacity-80 lg:flex"
    >
      <span className="relative block size-[150px]">
        <span aria-hidden className="absolute -inset-1.5 rounded-full" style={segmentedRing(group.stories.length, group.seen)} />
        <span className="absolute inset-0 overflow-hidden rounded-full bg-white/10">
          {photo ? (
            <RemoteImage src={photo} alt={name} fill sizes="150px" className="object-cover brightness-75" />
          ) : (
            <video src={group.stories[0].s3Url} preload="metadata" muted playsInline className={cn("size-full object-cover brightness-75")} />
          )}
        </span>
      </span>
      <b className="text-13">{name}</b>
      <span className="-mt-1.5 text-xs-plus text-white/70">
        {day} · {group.stories.length}
      </span>
    </button>
  );
}
