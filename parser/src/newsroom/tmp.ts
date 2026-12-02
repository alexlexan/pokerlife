// parser/src/newsroom/tmp.ts — `tmp clean`: the agents' temp files from earlier runs (stage 0 of /newsroom).
import fs from "fs";
import path from "path";

/** What the agents and the orchestrator write: /tmp/nr-<name>-<id>.json, /tmp/nr-digest-extra.txt, /tmp/nr-post-source-<id>.txt. */
const TEMP_FILE = /^nr-[^/]+\.(json|txt)$/;

/** Removes nr-*.json / nr-*.txt regular files and symlinks (the link, never its target) in `dir`; directories are left alone. */
export function cleanTmp(dir = "/tmp"): { removed: string[]; errors: string[] } {
  const removed: string[] = [];
  const errors: string[] = [];
  for (const name of fs.readdirSync(dir)) {
    if (!TEMP_FILE.test(name)) continue;
    const p = path.join(dir, name);
    try {
      const st = fs.lstatSync(p);
      if (!st.isFile() && !st.isSymbolicLink()) continue;
      fs.unlinkSync(p);
      removed.push(name);
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { removed, errors };
}
