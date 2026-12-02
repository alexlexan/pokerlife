// parser/src/newsroom/progress.ts — what the run actually did, for an honest heartbeat (`heartbeat --from-run`).
// The CLI itself counts its successful content writes and failed ones; agents cannot report progress.

export const PROGRESS_KEY = "newsroom:run-progress";

export interface RunProgress { startedAt: string; writes: number; errors: number }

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
      return { startedAt: v.startedAt, writes: v.writes, errors: v.errors };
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

/**
 * ok when the run wrote something, or had nothing to do (zero failed writes); fail:nowork when every write failed
 * or the progress is unknown (start never recorded, API down).
 */
export function statusFromRun(raw: string | null): "ok" | "fail:nowork" {
  const p = parseProgress(raw);
  if (!p) return "fail:nowork";
  return p.writes > 0 || p.errors === 0 ? "ok" : "fail:nowork";
}
