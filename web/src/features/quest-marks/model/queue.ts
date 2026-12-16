// web/src/features/quest-marks/model/queue.ts — the localStorage retry queue of quest marks (pure). `sent`: ids sent
// today (UTC date) — the client-side dedupe, so a reread never resends (the server dedupes forever anyway).
// A mark answered `too_fast` (the server's pace: one mark slot per quest dwell) stays pending with `after`: it isn't
// sent again before then, not even by the flush right after a new mark — no tight loop.
export const MAX_BATCH = 20;
const MAX_PENDING = 100;
const MAX_SENT = 500;
const PENDING_TTL_MS = 3 * 86_400_000;
/** A too_fast mark waits at least one timer flush (use-quest-flusher.ts FLUSH_MS) before it is resent. */
export const RETRY_MIN_MS = 20_000;

/** `after`: not before this moment (ms) — a too_fast answer. `id`: the dedupe id when `key|ref` isn't enough
 *  (targets.ts; only `key` and `ref` go to the server). */
export type QuestMark = { key: string; ref: string; at: number; after?: number; id?: string };
export type MarkIn = { key: string; ref: string; id?: string };
export type QueueState = { day: string; sent: string[]; pending: QuestMark[] };
export const EMPTY_QUEUE: QueueState = { day: "", sent: [], pending: [] };

export const idOf = (m: MarkIn): string => m.id ?? `${m.key}|${m.ref}`;

/** The id suffix of «Ночная сессия»'s start mark (track.ts). */
export const START_SUFFIX = "#start";
/** What goes to the server: key and ref, plus `start: true` on a night start mark (a final mark without its start on
 *  the server is answered too_fast, not burned). */
export const toWire = (m: MarkIn): { key: string; ref: string; start?: true } =>
  m.id?.endsWith(START_SUFFIX) ? { key: m.key, ref: m.ref, start: true } : { key: m.key, ref: m.ref };
export const utcDay = (now: number): string => new Date(now).toISOString().slice(0, 10);

/** A new UTC day forgets `sent`; marks older than 3 days are dropped. */
export const rollDay = (s: QueueState, now: number): QueueState => {
  const pending = s.pending.filter((m) => now - m.at < PENDING_TTL_MS);
  const day = utcDay(now);
  return s.day === day && pending.length === s.pending.length ? s : { day, sent: s.day === day ? s.sent : [], pending };
};

export const enqueue = (s: QueueState, m: MarkIn, now: number): QueueState => {
  const r = rollDay(s, now);
  const id = idOf(m);
  if (r.sent.includes(id) || r.pending.some((p) => idOf(p) === id)) return r;
  return { ...r, pending: [...r.pending, { key: m.key, ref: m.ref, at: now, ...(m.id ? { id: m.id } : {}) }].slice(-MAX_PENDING) };
};

/** Up to MAX_BATCH marks due now (a too_fast one waits for its `after`). */
export const nextBatch = (s: QueueState, now: number): QuestMark[] =>
  s.pending.filter((m) => (m.after ?? 0) <= now).slice(0, MAX_BATCH);

/** The server answered the batch: every status is final, so it moves to `sent` — except `too_fast`, which stays
 *  pending until `retryIn` (at least RETRY_MIN_MS) has passed. Results come in the batch's order (matched by index,
 *  checked by key and ref), so two marks of one `key|ref` with different ids settle apart. */
export const settle = (
  s: QueueState,
  batch: QuestMark[],
  results: readonly { key: string; ref: string; status: string; retryIn: number }[],
  now: number,
): QueueState => {
  const later = new Map<string, number>();
  batch.forEach((m, i) => {
    const r = results[i]?.key === m.key && results[i]?.ref === m.ref ? results[i] : results.find((x) => x.key === m.key && x.ref === m.ref);
    if (r?.status === "too_fast") later.set(idOf(m), now + Math.max(RETRY_MIN_MS, r.retryIn * 1000));
  });
  const done = new Set(batch.map(idOf).filter((id) => !later.has(id)));
  return {
    ...s,
    pending: s.pending.filter((m) => !done.has(idOf(m))).map((m) => (later.has(idOf(m)) ? { ...m, after: later.get(idOf(m)) } : m)),
    sent: [...s.sent, ...done].slice(-MAX_SENT),
  };
};

/** The server refused the batch for good (400, 403): forget it. */
export const dropBatch = (s: QueueState, batch: QuestMark[]): QueueState => {
  const done = new Set(batch.map(idOf));
  return { ...s, pending: s.pending.filter((m) => !done.has(idOf(m))) };
};

const isMark = (x: unknown): x is QuestMark =>
  !!x && typeof (x as QuestMark).key === "string" && typeof (x as QuestMark).ref === "string" && typeof (x as QuestMark).at === "number" &&
  ((x as QuestMark).after === undefined || typeof (x as QuestMark).after === "number") &&
  ((x as QuestMark).id === undefined || typeof (x as QuestMark).id === "string");

export const parseQueue = (raw: string | null): QueueState => {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<QueueState> | null;
    if (!v || typeof v.day !== "string" || !Array.isArray(v.sent) || !Array.isArray(v.pending)) return EMPTY_QUEUE;
    return { day: v.day, sent: v.sent.filter((x): x is string => typeof x === "string"), pending: v.pending.filter(isMark) };
  } catch {
    return EMPTY_QUEUE;
  }
};
