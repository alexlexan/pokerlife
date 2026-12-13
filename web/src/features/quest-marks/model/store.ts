// web/src/features/quest-marks/model/store.ts — the queue in localStorage (one per signed-in account) and the last
// answer for each mark (for the plate). Plain fetch only: no sendBeacon, no unload handlers — what isn't sent stays
// in the queue and goes with the next flush (timer) or the next visit.
import { ApiError, apiFetchWithError } from "@/lib/api";
import type { QuestMarkResult, QuestMarksResult } from "@/types/api";
import { dropBatch, enqueue, nextBatch, parseQueue, rollDay, settle, type QueueState } from "./queue";

/** Fired after a mark is queued: the flusher sends it at once. */
export const MARK_EVENT = "pl:quest-mark";
const storageKey = (account: string) => `pl:quest-marks:${account}`;

const load = (account: string): QueueState => {
  try {
    return parseQueue(localStorage.getItem(storageKey(account)));
  } catch {
    return parseQueue(null);
  }
};
const save = (account: string, s: QueueState) => {
  try {
    localStorage.setItem(storageKey(account), JSON.stringify(s));
  } catch {
    // storage full or blocked: the mark is lost, nothing else breaks
  }
};

export const addMark = (account: string, m: { key: string; ref: string }) => {
  save(account, enqueue(load(account), m, Date.now()));
  window.dispatchEvent(new Event(MARK_EVENT));
};

const results = new Map<string, QuestMarkResult>();
const listeners = new Set<() => void>();
let version = 0;
export const subscribeResults = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const resultsVersion = () => version;
export const resultFor = (key: string, ref: string) => results.get(`${key}|${ref}`);

let inFlight = false;

export type FlushState = "idle" | "sent" | "retry";

/** Sends one batch of the marks due. `retry`: nothing was answered (offline, 401, 429, 5xx) — the batch stays queued;
 *  a mark answered too_fast stays queued too, until its retry time (queue.ts settle). */
export const flushMarks = async (account: string, token: string): Promise<{ state: FlushState; results: QuestMarkResult[] }> => {
  if (inFlight) return { state: "idle", results: [] };
  const batch = nextBatch(rollDay(load(account), Date.now()), Date.now());
  if (batch.length === 0) return { state: "idle", results: [] };
  inFlight = true;
  try {
    const r = await apiFetchWithError<QuestMarksResult>("/me/quests/marks", token, {
      method: "POST",
      body: JSON.stringify({ items: batch.map(({ key, ref }) => ({ key, ref })) }),
    });
    save(account, settle(load(account), batch, r.results, Date.now()));
    for (const x of r.results) results.set(`${x.key}|${x.ref}`, x);
    version++;
    listeners.forEach((f) => f());
    return { state: "sent", results: r.results };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 400 || e.status === 403)) {
      save(account, dropBatch(load(account), batch));
      return { state: "sent", results: [] };
    }
    return { state: "retry", results: [] };
  } finally {
    inFlight = false;
  }
};
