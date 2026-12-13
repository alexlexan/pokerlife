// web/src/features/quest-marks/model/queue.ts — the localStorage retry queue of quest marks (pure). `sent`: ids sent
// today (MSK date) — the client-side dedupe, so a reread never resends (the server dedupes forever anyway).
export const MAX_BATCH = 20;
const MAX_PENDING = 100;
const MAX_SENT = 500;
const PENDING_TTL_MS = 3 * 86_400_000;
const MSK_MS = 3 * 3600_000;

export type QuestMark = { key: string; ref: string; at: number };
export type QueueState = { day: string; sent: string[]; pending: QuestMark[] };
export const EMPTY_QUEUE: QueueState = { day: "", sent: [], pending: [] };

const idOf = (m: { key: string; ref: string }) => `${m.key}|${m.ref}`;
export const mskDay = (now: number): string => new Date(now + MSK_MS).toISOString().slice(0, 10);

/** A new MSK day forgets `sent`; marks older than 3 days are dropped. */
export const rollDay = (s: QueueState, now: number): QueueState => {
  const pending = s.pending.filter((m) => now - m.at < PENDING_TTL_MS);
  const day = mskDay(now);
  return s.day === day && pending.length === s.pending.length ? s : { day, sent: s.day === day ? s.sent : [], pending };
};

export const enqueue = (s: QueueState, m: { key: string; ref: string }, now: number): QueueState => {
  const r = rollDay(s, now);
  const id = idOf(m);
  if (r.sent.includes(id) || r.pending.some((p) => idOf(p) === id)) return r;
  return { ...r, pending: [...r.pending, { key: m.key, ref: m.ref, at: now }].slice(-MAX_PENDING) };
};

export const nextBatch = (s: QueueState): QuestMark[] => s.pending.slice(0, MAX_BATCH);

/** The server answered the batch: every status is final, so it moves to `sent`. */
export const settle = (s: QueueState, batch: QuestMark[]): QueueState => {
  const done = new Set(batch.map(idOf));
  return { ...s, pending: s.pending.filter((m) => !done.has(idOf(m))), sent: [...s.sent, ...done].slice(-MAX_SENT) };
};

/** The server refused the batch for good (400, 403): forget it. */
export const dropBatch = (s: QueueState, batch: QuestMark[]): QueueState => {
  const done = new Set(batch.map(idOf));
  return { ...s, pending: s.pending.filter((m) => !done.has(idOf(m))) };
};

const isMark = (x: unknown): x is QuestMark =>
  !!x && typeof (x as QuestMark).key === "string" && typeof (x as QuestMark).ref === "string" && typeof (x as QuestMark).at === "number";

export const parseQueue = (raw: string | null): QueueState => {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<QueueState> | null;
    if (!v || typeof v.day !== "string" || !Array.isArray(v.sent) || !Array.isArray(v.pending)) return EMPTY_QUEUE;
    return { day: v.day, sent: v.sent.filter((x): x is string => typeof x === "string"), pending: v.pending.filter(isMark) };
  } catch {
    return EMPTY_QUEUE;
  }
};
