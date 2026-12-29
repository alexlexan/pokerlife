"use client";

import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";
import { progressKey, readProgress } from "../lib/progress";
import { activeChapter, parseStart } from "../lib/video";
import { usePlayer, type PlayerVideo } from "../model/use-player";
import { useShortcuts } from "../model/use-shortcuts";
import { ChapterList } from "./chapter-list";
import { PlayerControls } from "./player-controls";
import { PlayerError, PlayerNotice, PlayerStart } from "./player-overlays";
import { PlayerSurface } from "./player-surface";
import { ShortcutHints } from "./shortcut-hints";

type VideoPlayerProps = { video: PlayerVideo & { slug: string }; children?: ReactNode };
const never = () => () => {};
const nothing = () => null;

/** Our own player: chapters on the timeline, speed, quality, keys, double tap, continue where you stopped.
 *  Nothing but the poster loads before the first play. `children` stand between the player and the chapter list. */
export const VideoPlayer = ({ video, children }: VideoPlayerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const key = progressKey(video.slug, useLocale());
  const p = usePlayer(video, key, videoRef, stageRef);
  useShortcuts(p, stageRef);
  // browser-only values: absent in the server HTML
  const linked = useSyncExternalStore(never, () => parseStart(window.location.search, video.durationSec), nothing);
  const remembered = useSyncExternalStore(never, () => readProgress(key, video.durationSec), nothing);

  return (
    <div>
      <div
        ref={stageRef}
        tabIndex={-1}
        onPointerMove={(e) => e.pointerType === "mouse" && p.started && p.wake()}
        onPointerLeave={(e) => e.pointerType === "mouse" && p.sleep()}
        className={cn("relative aspect-video overflow-hidden bg-black outline-none", !p.fullscreen && "rounded-tile border border-ink/9", p.started && !p.visible && "cursor-none")}
      >
        <video ref={videoRef} src={p.src} poster={video.posterUrl} aria-label={video.title} playsInline preload={p.started ? "metadata" : "none"} className="size-full" {...p.events} />
        {!p.started && <PlayerStart player={p} linked={linked} remembered={remembered} />}
        {p.started && !p.failed && (
          <>
            <PlayerSurface player={p} />
            <PlayerControls player={p} chapters={video.chapters} stageRef={stageRef} />
            <PlayerNotice player={p} />
          </>
        )}
        {p.failed && <PlayerError player={p} />}
      </div>
      <ShortcutHints />
      {children}
      <ChapterList
        chapters={video.chapters}
        active={p.started ? activeChapter(video.chapters, p.time) : -1}
        onPick={(time) => {
          if (!p.started) return p.start(time);
          p.moveTo(time);
          p.play();
        }}
      />
    </div>
  );
};
