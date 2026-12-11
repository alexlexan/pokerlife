export const MAX_DOTS = 7;

/** Indices of a sliding window of dots centred on the current slide. */
export const dotWindow = (total: number, current: number): number[] => {
  if (total <= MAX_DOTS) return Array.from({ length: total }, (_, i) => i);
  const start = Math.min(Math.max(0, current - Math.floor(MAX_DOTS / 2)), total - MAX_DOTS);
  return Array.from({ length: MAX_DOTS }, (_, i) => start + i);
};
