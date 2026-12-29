import type { LearnVideoChapter } from "@/types/api";

export type Segment = { start: number; end: number; title: string | null };

export const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

/** The timeline cut at the chapters; one untitled piece when there are none. Covers the whole video without holes. */
export const segments = (chapters: readonly LearnVideoChapter[], duration: number): Segment[] => {
  const inside = chapters.filter((c) => c.t < duration);
  const titled = inside.map((c, i) => ({ start: c.t, end: inside[i + 1]?.t ?? duration, title: c.title }));
  if (titled[0]?.start === 0) return titled;
  return [{ start: 0, end: titled[0]?.start ?? duration, title: null }, ...titled];
};

/** How much of a segment lies before `time`, 0–1. */
export const filled = (s: Segment, time: number): number => clamp((time - s.start) / (s.end - s.start), 0, 1);

export const DOUBLE_TAP_MS = 300;
export type Tap = { at: number; side: -1 | 0 | 1 };

/** Which third of the player was touched: left −1, middle 0, right 1. */
export const tapSide = (x: number, width: number): Tap["side"] => (x < width / 3 ? -1 : x > (width * 2) / 3 ? 1 : 0);

/** A second quick tap on the same outer third. */
export const isDoubleTap = (prev: Tap | null, next: Tap): boolean =>
  prev !== null && next.side !== 0 && prev.side === next.side && next.at - prev.at <= DOUBLE_TAP_MS;
