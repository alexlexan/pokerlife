// parser/src/newsroom/tmp.ts — `tmp clean`: the agents' temp files from earlier runs (stage 0 of /newsroom).
import fs from "fs";
import path from "path";

/** What the agents and the orchestrator write: /tmp/nr-<name>-<id>.json, /tmp/nr-digest-extra.txt, /tmp/nr-post-source-<id>.txt,
 *  images saved by `media view` (/tmp/nr-<agent>-view-<hash>.jpg). */
const TEMP_FILE = /^nr-[^/]+\.(json|txt|jpg|png|webp|gif|avif)$/;

/**
 * Files younger than this belong to a session that may still be working: an operator command (`/post` keeps the owner's
 * text in nr-post-source-<id>.txt), an `ops/run-agent.sh` task or the hourly release — none of them holds the full run's
 * lock. Agent sessions are capped at 2 h, so anything older is left over — except the owner's `/post` source text: an
 * owner's chat session has no cap and the card may wait for him, so it is kept for POST_SOURCE_MIN_AGE_MS.
 */
export const TMP_MIN_AGE_MS = 3 * 60 * 60 * 1000;
export const POST_SOURCE_MIN_AGE_MS = 72 * 60 * 60 * 1000;
const POST_SOURCE = /^nr-post-source-/;
export const DIGEST_EXTRA_MIN_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const DIGEST_EXTRA = "nr-digest-extra.txt";

function minAgeFor(name: string, minAgeMs: number): number {
  if (minAgeMs <= 0) return minAgeMs;
  if (name === DIGEST_EXTRA) return Math.max(minAgeMs, DIGEST_EXTRA_MIN_AGE_MS);
  if (POST_SOURCE.test(name)) return Math.max(minAgeMs, POST_SOURCE_MIN_AGE_MS);
  return minAgeMs;
}

/**
 * Removes nr-*.json / nr-*.txt regular files and symlinks (the link, never its target) in `dir` that are older than
 * `minAgeMs`; directories are left alone.
 */
export function cleanTmp(dir = "/tmp", minAgeMs = TMP_MIN_AGE_MS, now = Date.now()): { removed: string[]; kept: string[]; errors: string[] } {
  const kept: string[] = [];
  const removed: string[] = [];
  const errors: string[] = [];
  for (const name of fs.readdirSync(dir)) {
    if (!TEMP_FILE.test(name)) continue;
    const p = path.join(dir, name);
    try {
      const st = fs.lstatSync(p);
      if (!st.isFile() && !st.isSymbolicLink()) continue;
      const minAge = minAgeFor(name, minAgeMs);
      if (minAge > 0 && now - st.mtimeMs < minAge) {
        kept.push(name);
        continue;
      }
      fs.unlinkSync(p);
      removed.push(name);
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { removed, kept, errors };
}
