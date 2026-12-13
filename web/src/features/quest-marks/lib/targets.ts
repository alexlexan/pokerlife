// web/src/features/quest-marks/lib/targets.ts — what each page can mark (pure). The minimum time on the page comes
// from the server (GET /me/quests `dwellSec`, the catalog's number): the server earns each quest one mark slot per
// dwellSec of wall time, so a mark sent sooner comes back `too_fast` (store.ts keeps it and resends it later).
import { isNewsFeedPost, type NewsFeedPostFields } from "@/entities/post";
import type { QuestKey } from "@/types/api";

export type QuestTarget = {
  key: QuestKey;
  ref: string;
  /** also needs the end of the text seen (the sentinel) */
  sentinel?: boolean;
  /** only 02:00–06:00 MSK («Ночная сессия»; the server re-checks with its own clock) */
  night?: boolean;
  /** the client dedupe id when `key|ref` isn't enough («Зритель»: one per broadcast, `viewer|<id>@<startedAt>`) */
  id?: string;
};

/** «Читатель»: only a post the news feed shows (owner's rule; the server re-checks with NEWS_FEED_WHERE). */
export const postTargets = (post: NewsFeedPostFields & { id: string }): QuestTarget[] =>
  isNewsFeedPost(post) ? [{ key: "reader", ref: post.id, sentinel: true }] : [];

/** «Зритель» counts each broadcast once (the server: `<id>@<startedAt>`): the client dedupe id carries the start too,
 *  so a second broadcast of the channel on the same MSK day is sent. */
export const streamTargets = (streamId: string, isLive: boolean, startedAt: string | null): QuestTarget[] =>
  isLive
    ? [
        { key: "viewer", ref: streamId, ...(startedAt ? { id: `viewer|${streamId}@${startedAt}` } : {}) },
        { key: "night-session", ref: `s:${streamId}`, night: true },
      ]
    : [];

/** A festival page: «Болельщик» and «Ночная сессия» while it runs (the server also needs its live coverage on). */
export const festivalTargets = (festivalId: string, status: string): QuestTarget[] =>
  status === "ONGOING"
    ? [
        { key: "fan-live", ref: festivalId },
        { key: "night-session", ref: `f:${festivalId}`, night: true },
      ]
    : [];

export const ruleTargets = (game: string): QuestTarget[] => [{ key: "all-rules", ref: game }];
export const termTargets = (term: string): QuestTarget[] => [{ key: "glossary", ref: term }];

export const isNightMsk = (now: number): boolean => {
  const h = new Date(now + 3 * 3600_000).getUTCHours();
  return h >= 2 && h < 6;
};

/** The targets to track now with their visible time needed: taken quests only (key → the server's dwell, ms),
 *  night ones only at night. */
export const activeTargets = (
  targets: QuestTarget[],
  taken: ReadonlyMap<string, number>,
  now: number,
): (QuestTarget & { dwellMs: number })[] =>
  targets.flatMap((t) => {
    const dwellMs = taken.get(t.key);
    return dwellMs !== undefined && (!t.night || isNightMsk(now)) ? [{ ...t, dwellMs }] : [];
  });

/** My taken quests → key → dwell in ms (GET /me/quests `dwellSec`). */
export const takenDwell = (taken: readonly { key: string; dwellSec: number }[]): Map<string, number> =>
  new Map(taken.map((q) => [q.key, q.dwellSec * 1000]));
