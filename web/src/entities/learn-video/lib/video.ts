import type { LearnVideoChapter, LearnVideoDetail, LearnVideoKind } from "@/types/api";

export type Quality = { name: "1080" | "720"; url: string };
export const KINDS = ["TOURNAMENT", "DEEP_RUN", "HAND", "THEORY"] as const satisfies readonly LearnVideoKind[];

/** Kinds that have videos, with their counts. */
export const kindsOf = (videos: readonly { kind: LearnVideoKind }[]) =>
  KINDS.map((kind) => ({ kind, n: videos.filter((v) => v.kind === kind).length })).filter((k) => k.n > 0);

/** "1:05", "1:02:05". */
export const formatDuration = (sec: number): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  const [h, m, s] = [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60];
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};

export const qualities = (v: Pick<LearnVideoDetail, "url1080" | "url720">): Quality[] => [
  ...(v.url1080 ? [{ name: "1080" as const, url: v.url1080 }] : []),
  ...(v.url720 ? [{ name: "720" as const, url: v.url720 }] : []),
];

/** Phones start with the lighter file. */
export const startQuality = (list: readonly Quality[], desktop: boolean): Quality["name"] => (desktop ? list[0] : list[list.length - 1]).name;

/** `?t=<seconds>` of the page URL; null when absent or outside the video. */
export const parseStart = (search: string, durationSec: number): number | null => {
  const raw = new URLSearchParams(search).get("t") ?? "";
  return /^\d+$/.test(raw) && Number(raw) < durationSec ? Number(raw) : null;
};

/** Index of the chapter at `time`; -1 before the first one. */
export const activeChapter = (chapters: readonly LearnVideoChapter[], time: number): number => chapters.findLastIndex((c) => c.t <= time);

const SITES: Record<string, string> = {
  "t.me": "Telegram", "youtube.com": "YouTube", "twitch.tv": "Twitch", "x.com": "X", "instagram.com": "Instagram", "vk.com": "VK",
};

/** "Telegram" for a t.me address; the bare domain for a site we don't know. */
export const authorLinkLabel = (href: string): string => {
  const host = new URL(href).hostname.replace(/^(www|m)\./, "");
  return SITES[host] ?? host;
};
