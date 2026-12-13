// web/src/features/quest-marks/model/dwell.ts — time spent on a page while it is visible (pure). Ticks every second;
// only the time between two counting ticks is added, and a gap over MAX_GAP_MS (sleep, a throttled background tab) adds 0.
export const TICK_MS = 1000;
const MAX_GAP_MS = 5000;

export type Dwell = { ms: number; last: number | null };
export const DWELL_START: Dwell = { ms: 0, last: null };

export const dwellStep = (d: Dwell, now: number, counting: boolean): Dwell => {
  if (!counting) return { ms: d.ms, last: null };
  const gap = d.last === null ? 0 : now - d.last;
  return { ms: d.ms + (gap > 0 && gap <= MAX_GAP_MS ? gap : 0), last: now };
};
