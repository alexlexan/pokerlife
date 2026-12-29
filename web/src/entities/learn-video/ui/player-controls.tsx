import type { RefObject } from "react";
import { MaximizeIcon, MinimizeIcon, PauseIcon, PictureInPicture2Icon, PlayIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LearnVideoChapter } from "@/types/api";
import { cn } from "@/lib/utils";
import { STEP_SEC } from "../lib/keys";
import { activeChapter, formatDuration } from "../lib/video";
import type { Player } from "../model/use-player";
import { PLAYER_RING, PlayerButton, StepIcon } from "./player-button";
import { PlayerMenus, PlayerSheet } from "./player-menus";
import { PlayerTimeline } from "./player-timeline";

type PlayerControlsProps = { player: Player; chapters: LearnVideoChapter[]; stageRef: RefObject<HTMLDivElement | null> };
const ROUND = "rounded-full bg-black/50 hover:bg-black/70";

/** Buttons over the video: a bar on desktop, large centre buttons and a settings sheet on a phone. */
export const PlayerControls = ({ player: p, chapters, stageRef }: PlayerControlsProps) => {
  const t = useTranslations("learnVideos");
  const silent = p.muted || p.volume === 0;
  const chapter = chapters[activeChapter(chapters, p.time)]?.title;

  const back = <PlayerButton label={t("back10")} onClick={() => p.step(-STEP_SEC)} className={cn(!p.desktop && [ROUND, "size-12"])}><StepIcon back /></PlayerButton>;
  const forward = <PlayerButton label={t("forward10")} onClick={() => p.step(STEP_SEC)} className={cn(!p.desktop && [ROUND, "size-12"])}><StepIcon /></PlayerButton>;
  const toggle = (
    <PlayerButton label={t(p.playing ? "pause" : "resume")} onClick={p.toggle} className={cn("[&_svg]:fill-current", !p.desktop && [ROUND, "size-16 [&_svg]:size-8"])}>
      {p.playing ? <PauseIcon strokeWidth={0} /> : <PlayIcon strokeWidth={0} />}
    </PlayerButton>
  );
  const full = <PlayerButton label={t(p.fullscreen ? "exitFullscreen" : "fullscreen")} onClick={() => void p.toggleFullscreen()}>{p.fullscreen ? <MinimizeIcon /> : <MaximizeIcon />}</PlayerButton>;
  const clock = <span className="tabular-nums text-13 whitespace-nowrap md:text-sm">{formatDuration(Math.floor(p.time))} / {formatDuration(Math.floor(p.duration))}</span>;

  return (
    <div
      onClick={(e) => {
        // after a mouse click the keys must act on the player, not press the same button again
        if (e.detail > 0 && !(e.target as Element).closest("[aria-haspopup]")) stageRef.current?.focus({ preventScroll: true });
      }}
      className={cn(
        "pointer-events-none absolute inset-0 text-white transition-opacity duration-200 focus-within:opacity-100",
        p.desktop ? "bg-linear-to-t from-black/85 to-transparent to-45%" : "bg-black/40",
        !p.visible && "opacity-0",
      )}
    >
      {!p.desktop && (
        <>
          <div className={cn("absolute inset-0 bottom-6 flex items-center justify-center gap-7", p.visible && "[&>button]:pointer-events-auto")}>{back}{!p.waiting || !p.playing ? toggle : <span className="size-16" />}{forward}</div>
          <div className={cn(p.visible && "pointer-events-auto")}><PlayerSheet player={p} stageRef={stageRef} /></div>
        </>
      )}
      <div className={cn("absolute inset-x-3.5 bottom-0.5 md:inset-x-5 md:bottom-2", p.visible && "pointer-events-auto")}>
        {!p.desktop && <div className={cn("-mr-2.5 -mb-1.5 flex items-center justify-between", p.held && "invisible")}>{clock}{full}</div>}
        <PlayerTimeline player={p} chapters={chapters} />
        {p.desktop && (
          <div className="-mx-2 flex items-center gap-0.5">
            {toggle}{back}{forward}
            <div className="group/volume flex items-center">
              <PlayerButton label={t(silent ? "unmute" : "mute")} onClick={p.toggleMute}>{silent ? <VolumeXIcon /> : <Volume2Icon />}</PlayerButton>
              <input
                type="range" min={0} max={1} step={0.05}
                value={p.muted ? 0 : p.volume}
                onChange={(e) => p.changeVolume(Number(e.target.value))}
                aria-label={t("volume")}
                className={cn("h-11 w-0 cursor-pointer rounded opacity-0 accent-white transition-all group-focus-within/volume:w-20 group-focus-within/volume:opacity-100 group-hover/volume:w-20 group-hover/volume:opacity-100", PLAYER_RING)}
              />
            </div>
            <span className="ml-2">{clock}</span>
            <span className="ml-3 min-w-0 flex-1 truncate text-sm text-white/80">{chapter}</span>
            <PlayerMenus player={p} stageRef={stageRef} />
            {document.pictureInPictureEnabled && <PlayerButton label={t("pip")} onClick={p.togglePip}><PictureInPicture2Icon /></PlayerButton>}
            {full}
          </div>
        )}
      </div>
    </div>
  );
};
