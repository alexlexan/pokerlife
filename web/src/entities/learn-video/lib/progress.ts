// Where the viewer stopped, in this browser only. Storage can be missing or full (private mode): then nothing is remembered.
export const progressKey = (slug: string, lang: string): string => `learn-video:${lang}:${slug}`;

/** Worth coming back to: not the first seconds and not the closing ones. */
export const worthResuming = (time: number, duration: number): boolean => time >= 10 && time < duration - Math.min(15, duration * 0.05);

export const readProgress = (key: string, duration: number): number | null => {
  try {
    const time = Number(localStorage.getItem(key));
    return Number.isFinite(time) && worthResuming(time, duration) ? Math.floor(time) : null;
  } catch {
    return null;
  }
};

export const saveProgress = (key: string, time: number, duration: number): void => {
  try {
    if (worthResuming(time, duration)) localStorage.setItem(key, String(Math.floor(time)));
    else localStorage.removeItem(key);
  } catch {}
};
