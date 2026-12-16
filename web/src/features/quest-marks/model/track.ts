// web/src/features/quest-marks/model/track.ts — one page's tracking state (pure): visible time per target and the
// targets already queued. It outlives a change of my taken quests (a refetch, «Взять» elsewhere) and is reset only when
// the page's targets change (another post in the modal). A night target («Ночная сессия») also sends a start mark as
// soon as it is active (the server stores it and counts the next mark of that ref only dwellSec later): its own dedupe
// id `key|ref#start`, so the queue keeps the start and the final mark apart.
import type { QuestTarget } from "../lib/targets";
import { DWELL_START, dwellStep, type Dwell } from "./dwell";
import { START_SUFFIX } from "./queue";

export type Track = { ids: string; dwell: Map<string, Dwell>; done: Set<string>; started: Set<string> };

export const targetIds = (targets: readonly { key: string; ref: string }[]): string => targets.map((t) => `${t.key}|${t.ref}`).join(",");

/** The state for these target ids: the same one while they stay, a fresh one when they change. */
export const trackFor = (t: Track | null, ids: string): Track =>
  t && t.ids === ids ? t : { ids, dwell: new Map(), done: new Set(), started: new Set() };

/** One tick: adds visible time to each active target; returns the marks to queue now: night starts, then the targets
 *  done (each once per state). */
export const trackTick = (
  t: Track,
  active: readonly (QuestTarget & { dwellMs: number })[],
  now: number,
  visible: boolean,
  endSeen: boolean,
): QuestTarget[] => {
  const out: QuestTarget[] = [];
  for (const x of active) {
    const id = `${x.key}|${x.ref}`;
    if (t.done.has(id)) continue;
    if (x.night && !t.started.has(id)) {
      t.started.add(id);
      out.push({ key: x.key, ref: x.ref, night: true, id: `${id}${START_SUFFIX}` });
    }
    const d = dwellStep(t.dwell.get(id) ?? DWELL_START, now, visible);
    t.dwell.set(id, d);
    if (d.ms >= x.dwellMs && (!x.sentinel || endSeen)) {
      t.done.add(id);
      out.push(x);
    }
  }
  return out;
};
