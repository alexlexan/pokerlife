// web/src/features/quest-marks/lib/targets.ts — what each page can mark, and the minimum time on it (pure).
// Client-side dwell is enough: rewards are tiny; the server checks refs, live status, night hours, dedupe and caps.
import { isNewsFeedPost, type NewsFeedPostFields } from "@/entities/post";
import type { QuestKey } from "@/types/api";

export type QuestTarget = {
  key: QuestKey;
  ref: string;
  /** visible time needed on the page */
  dwellMs: number;
  /** also needs the end of the text seen (the sentinel) */
  sentinel?: boolean;
  /** only 02:00–06:00 MSK («Ночная сессия»; the server re-checks with its own clock) */
  night?: boolean;
};

export const READ_MS = 15_000;
export const WATCH_MS = 120_000;
export const LIVE_MS = 60_000;
export const NIGHT_MS = 300_000;
export const RULES_MS = 20_000;
export const TERM_MS = 5_000;

/** «Читатель»: only a post the news feed shows (owner's rule; the server re-checks with NEWS_FEED_WHERE). */
export const postTargets = (post: NewsFeedPostFields & { id: string }): QuestTarget[] =>
  isNewsFeedPost(post) ? [{ key: "reader", ref: post.id, dwellMs: READ_MS, sentinel: true }] : [];

export const streamTargets = (streamId: string, isLive: boolean): QuestTarget[] =>
  isLive
    ? [
        { key: "viewer", ref: streamId, dwellMs: WATCH_MS },
        { key: "night-session", ref: `s:${streamId}`, dwellMs: NIGHT_MS, night: true },
      ]
    : [];

/** A festival page: «Болельщик» and «Ночная сессия» while it runs (the server also needs its live coverage on). */
export const festivalTargets = (festivalId: string, status: string): QuestTarget[] =>
  status === "ONGOING"
    ? [
        { key: "fan-live", ref: festivalId, dwellMs: LIVE_MS },
        { key: "night-session", ref: `f:${festivalId}`, dwellMs: NIGHT_MS, night: true },
      ]
    : [];

export const ruleTargets = (game: string): QuestTarget[] => [{ key: "all-rules", ref: game, dwellMs: RULES_MS }];
export const termTargets = (term: string): QuestTarget[] => [{ key: "glossary", ref: term, dwellMs: TERM_MS }];

export const isNightMsk = (now: number): boolean => {
  const h = new Date(now + 3 * 3600_000).getUTCHours();
  return h >= 2 && h < 6;
};

/** The targets to track now: taken quests only, night ones only at night. */
export const activeTargets = (targets: QuestTarget[], taken: ReadonlySet<string>, now: number): QuestTarget[] =>
  targets.filter((t) => taken.has(t.key) && (!t.night || isNightMsk(now)));
