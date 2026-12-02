// parser/src/newsroom/progress.ts — what the run actually did, for an honest heartbeat (`heartbeat --from-run`).
// The CLI itself counts its successful content writes and failed ones; agents cannot report progress.

export const PROGRESS_KEY = "newsroom:run-progress";

/** idle: the orchestrator reached the end of a full run (`heartbeat --status idle`) — makes 0 writes / 0 errors green. */
export interface RunProgress { startedAt: string; writes: number; errors: number; idle?: boolean }

export interface ProgressDeps {
  getState: (key: string) => Promise<string | null>;
  putState: (key: string, value: string) => Promise<unknown>;
  now: () => Date;
}

/** Commands whose success is real newsroom work (housekeeping — claim, cleanup, digest, state, scout mark — is not). */
const PROGRESS_WRITES = new Set([
  "cards create", "cards update", "cards publish", "posts edit", "lessons add",
  "players upsert", "players update", "players results-add", "festivals sync", "festivals update",
  "media upload", "media generate", "media add",
]);
export const isProgressWrite = (cmd: string) => PROGRESS_WRITES.has(cmd);

export function parseProgress(raw: string | null): RunProgress | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (v && typeof v === "object" && typeof v.startedAt === "string" && Number.isInteger(v.writes) && Number.isInteger(v.errors)) {
      return { startedAt: v.startedAt, writes: v.writes, errors: v.errors, ...(v.idle === true ? { idle: true } : {}) };
    }
  } catch { /* garbage */ }
  return null;
}

export async function resetProgress(d: ProgressDeps): Promise<void> {
  await d.putState(PROGRESS_KEY, JSON.stringify({ startedAt: d.now().toISOString(), writes: 0, errors: 0 }));
}

/**
 * +1 write or error. Best effort: never throws (the command's own result matters more). Parallel agents may
 * lose an increment to a read-modify-write race — the heartbeat only needs "any writes" / "any errors".
 */
export async function recordProgress(kind: "write" | "error", d: ProgressDeps): Promise<void> {
  try {
    const p = parseProgress(await d.getState(PROGRESS_KEY)) ?? { startedAt: d.now().toISOString(), writes: 0, errors: 0 };
    if (kind === "write") p.writes++;
    else p.errors++;
    await d.putState(PROGRESS_KEY, JSON.stringify(p));
  } catch { /* best effort */ }
}

/** The progress counter was (re)started at or after `since` (epoch seconds) — i.e. it belongs to the current run. */
export function startedSince(raw: string | null, since: number): boolean {
  const p = parseProgress(raw);
  const t = p ? Date.parse(p.startedAt) : NaN;
  return Number.isFinite(t) && Math.floor(t / 1000) >= since;
}

/**
 * The orchestrator's "reached the end" marker. Only marks the existing counter — never creates one, so a run whose
 * start was never recorded cannot turn green by marking idle.
 */
export async function markIdle(d: ProgressDeps): Promise<RunProgress> {
  const p = parseProgress(await d.getState(PROGRESS_KEY));
  if (!p) throw new Error("no run progress to mark idle (heartbeat --status start was not recorded)");
  p.idle = true;
  await d.putState(PROGRESS_KEY, JSON.stringify(p));
  return p;
}

/**
 * Only progress of THIS run counts (started at/after `since`, the run's start epoch recorded by ops/run-newsroom.sh).
 * ok when the run wrote something, or wrote nothing but failed nothing and reached the end (idle marker);
 * fail:nowork otherwise — including a run where nothing reached the CLI at all, or the progress is unknown/stale.
 */
export function statusFromRun(raw: string | null, since: number): "ok" | "fail:nowork" {
  if (!startedSince(raw, since)) return "fail:nowork";
  const p = parseProgress(raw)!;
  if (p.writes > 0) return "ok";
  return p.errors === 0 && p.idle === true ? "ok" : "fail:nowork";
}
