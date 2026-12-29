import { useEffect, useRef, useState, type RefObject, type SyntheticEvent } from "react";
import { useIsDesktop } from "@/shared/lib";
import type { LearnVideoDetail } from "@/types/api";
import { saveProgress } from "../lib/progress";
import { clamp } from "../lib/timeline";
import { qualities, startQuality, type Quality } from "../lib/video";

const HIDE_AFTER_MS = 2500;
const SAVE_EVERY_SEC = 5;
type VideoEvent = SyntheticEvent<HTMLVideoElement>;
/** iPhone: only the <video> itself can go full screen, with the system player. */
type AppleVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };
type Flash = { by: number; n: number };
export type PlayerVideo = Pick<LearnVideoDetail, "title" | "url1080" | "url720" | "posterUrl" | "durationSec" | "chapters">;

/** State and actions of the player. Nothing loads before `start`. */
export const usePlayer = (video: PlayerVideo, storageKey: string, videoRef: RefObject<HTMLVideoElement | null>, stageRef: RefObject<HTMLDivElement | null>) => {
  const pending = useRef<number | null>(null); // place to open once the (new) file has metadata
  const last = useRef(0); // last known place: survives a file swap or an error
  const saved = useRef(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const desktop = useIsDesktop();
  const list = qualities(video);

  // null until the first play: then it is fixed, so turning a phone never swaps the file mid-video
  const [chosen, setChosen] = useState<Quality["name"] | null>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(video.durationSec);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [awake, setAwake] = useState(false);
  const [held, setHeld] = useState(false); // an open menu or a drag keeps the controls on screen
  const [flash, setFlash] = useState<Flash | null>(null);
  const quality = chosen ?? startQuality(list, desktop);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null && document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      clearTimeout(hideTimer.current);
      clearTimeout(flashTimer.current);
    };
  }, [stageRef]);

  const wake = () => {
    setAwake(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setAwake(false), HIDE_AFTER_MS);
  };
  const sleep = () => {
    clearTimeout(hideTimer.current);
    setAwake(false);
  };

  // a refused or interrupted play: `pause` and `error` events show the outcome
  const play = () => void videoRef.current?.play().catch(() => {});

  const moveTo = (to: number) => {
    const v = videoRef.current;
    if (!v) return;
    const t = clamp(to, 0, duration);
    last.current = t;
    setTime(t);
    if (v.readyState >= HTMLMediaElement.HAVE_METADATA) v.currentTime = t;
    else pending.current = t;
  };

  const start = (from: number) => {
    setChosen(quality);
    setStarted(true);
    setWaiting(true);
    moveTo(from);
    play();
    wake();
    stageRef.current?.focus({ preventScroll: true });
  };

  const toggle = () => {
    if (videoRef.current?.paused) play();
    else videoRef.current?.pause();
    wake();
  };

  const step = (by: number) => {
    moveTo(last.current + by);
    wake();
    setFlash((f) => ({ by: f && Math.sign(f.by) === Math.sign(by) ? f.by + by : by, n: (f?.n ?? 0) + 1 }));
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 700);
  };

  const changeVolume = (to: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = clamp(Math.round(to * 100) / 100, 0, 1);
    v.muted = v.volume === 0;
    wake();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.volume === 0) v.volume = 0.5;
    v.muted = !v.muted;
    wake();
  };

  const changeRate = (to: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.defaultPlaybackRate = to; // kept when the file is swapped
    v.playbackRate = to;
  };

  const changeQuality = (name: Quality["name"]) => {
    const v = videoRef.current;
    if (!v || name === quality) return;
    pending.current = last.current;
    const resume = !v.paused;
    setChosen(name);
    if (!resume) return;
    setWaiting(true);
    requestAnimationFrame(play); // after React has put the new src on the element
  };

  const retry = () => {
    pending.current ??= last.current;
    setFailed(false);
    setWaiting(true);
    videoRef.current?.load();
    play();
  };

  const toggleFullscreen = async () => {
    const [stage, v] = [stageRef.current, videoRef.current as AppleVideo | null];
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      if (!stage?.requestFullscreen) return v?.webkitEnterFullscreen?.();
      await stage.requestFullscreen();
      // phones: the video is wide, so turn the picture; other devices refuse
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape");
    } catch {}
  };

  const togglePip = () => {
    const done = document.pictureInPictureElement ? document.exitPictureInPicture() : videoRef.current?.requestPictureInPicture();
    void done?.catch(() => {});
  };

  const events = {
    onPlay: () => setPlaying(true),
    onPlaying: () => setWaiting(false),
    onCanPlay: () => setWaiting(false),
    onWaiting: () => setWaiting(true),
    onPause: () => {
      setPlaying(false);
      if (pending.current === null) saveProgress(storageKey, last.current, duration);
    },
    onEnded: () => setPlaying(false),
    onLoadedMetadata: (e: VideoEvent) => {
      const v = e.currentTarget;
      if (Number.isFinite(v.duration)) setDuration(v.duration);
      if (pending.current !== null) v.currentTime = pending.current;
      pending.current = null;
    },
    onTimeUpdate: (e: VideoEvent) => {
      if (pending.current !== null) return; // a new file reports 0 before it is moved to its place
      const t = e.currentTarget.currentTime;
      last.current = t;
      setTime(t);
      if (Math.abs(t - saved.current) < SAVE_EVERY_SEC) return;
      saved.current = t;
      saveProgress(storageKey, t, duration);
    },
    onProgress: (e: VideoEvent) => {
      const { buffered: b, currentTime } = e.currentTarget;
      for (let i = 0; i < b.length; i++) if (b.start(i) <= currentTime && currentTime <= b.end(i)) setBuffered(b.end(i));
    },
    onVolumeChange: (e: VideoEvent) => {
      setVolume(e.currentTarget.volume);
      setMuted(e.currentTarget.muted);
    },
    onRateChange: (e: VideoEvent) => setRate(e.currentTarget.playbackRate),
    onError: () => {
      setWaiting(false);
      setPlaying(false);
      setFailed(true);
    },
  };

  return {
    src: list.find((q) => q.name === quality)!.url,
    list, quality, desktop, started, playing, waiting, failed, time, duration, buffered, volume, muted, rate, fullscreen, flash, held,
    visible: awake || held || !playing,
    events, start, play, toggle, moveTo, step, changeVolume, toggleMute, changeRate, changeQuality, retry, toggleFullscreen, togglePip, wake, sleep, hold: setHeld,
  };
};

export type Player = ReturnType<typeof usePlayer>;
