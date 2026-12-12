// Quiet hours on the «Уведомления» card: minutes from local midnight (the API's quietFrom / quietTo), from == to = off.

export const QUIET_STEP = 30;
const DAY_MINUTES = 24 * 60;

/** 540 → «09:00». */
export const formatMinutes = (m: number): string => {
  const v = ((Math.round(m) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
};

/** The selects' values: 00:00, 00:30 … 23:30. A stored value off the grid (set elsewhere) is kept as an extra option. */
export const quietOptions = (keep: number[] = []): number[] => {
  const grid = Array.from({ length: DAY_MINUTES / QUIET_STEP }, (_, i) => i * QUIET_STEP);
  return [...new Set([...grid, ...keep.filter((m) => m >= 0 && m < DAY_MINUTES)])].sort((a, b) => a - b);
};

/** «00:00–09:00», or null when quiet hours are off (from == to). */
export const quietRange = (from: number, to: number): string | null =>
  from === to ? null : `${formatMinutes(from)}–${formatMinutes(to)}`;
