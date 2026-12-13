// web/src/features/quest-marks/model/track.ts — one page's tracking state (pure): visible time per target and the
// targets already queued. It outlives a change of my taken quests (a refetch, «Взять» elsewhere) and is reset only when
// the page's targets change (another post in the modal).
import type { QuestTarget } from "../lib/targets";
import { DWELL_START, dwellStep, type Dwell } from "./dwell";

export type Track = { ids: string; dwell: Map<string, Dwell>; done: Set<string> };

export const targetIds = (targets: readonly { key: string; ref: string }[]): string => targets.map((t) => `${t.key}|${t.ref}`).join(",");

/** The state for these target ids: the same one while they stay, a fresh one when they change. */
export const trackFor = (t: Track | null, ids: string): Track =>
  t && t.ids === ids ? t : { ids, dwell: new Map(), done: new Set() };

/** One tick: adds visible time to each active target; returns the targets done now (each once per state). */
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
    const d = dwellStep(t.dwell.get(id) ?? DWELL_START, now, visible);
    t.dwell.set(id, d);
    if (d.ms >= x.dwellMs && (!x.sentinel || endSeen)) {
      t.done.add(id);
      out.push(x);
    }
  }
  return out;
};
