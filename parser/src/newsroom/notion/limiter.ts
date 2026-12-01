import fs from "fs";
import os from "os";
import path from "path";

export interface Limiter {
  acquire(): Promise<void>;
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Token spacing shared by every CLI process on this machine (parallel agents),
 * so together they stay under Notion's ~3 requests/second.
 * Lock = atomic mkdir; state = next allowed timestamp in a file.
 */
export function createFileLimiter(opts: {
  dir?: string;
  ratePerSec?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}): Limiter {
  const dir = opts.dir ?? path.join(os.tmpdir(), "pokerlife-notion-limiter");
  const interval = 1000 / (opts.ratePerSec ?? 3);
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? realSleep;
  const lockDir = path.join(dir, "lock");
  const stateFile = path.join(dir, "next");
  fs.mkdirSync(dir, { recursive: true });

  async function lock() {
    for (let i = 0; ; i++) {
      try {
        fs.mkdirSync(lockDir);
        return;
      } catch {
        try {
          if (Date.now() - fs.statSync(lockDir).mtimeMs > 5_000) fs.rmSync(lockDir, { recursive: true, force: true });
        } catch { /* lock vanished between calls */ }
        if (i > 500) throw new Error("Notion limiter lock timeout");
        await realSleep(10);
      }
    }
  }

  return {
    async acquire() {
      await lock();
      let wait: number;
      try {
        const t = now();
        const next = fs.existsSync(stateFile) ? Number(fs.readFileSync(stateFile, "utf8")) || 0 : 0;
        const slot = Math.max(t, next);
        wait = slot - t;
        fs.writeFileSync(stateFile, String(slot + interval));
      } finally {
        fs.rmSync(lockDir, { recursive: true, force: true });
      }
      await sleep(wait);
    },
  };
}
