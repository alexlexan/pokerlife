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

  const STALE_MS = 10_000;
  const TIMEOUT_MS = 30_000;

  async function lock() {
    const deadline = Date.now() + TIMEOUT_MS;
    for (;;) {
      try {
        fs.mkdirSync(lockDir);
        return;
      } catch {
        try {
          if (Date.now() - fs.statSync(lockDir).mtimeMs > STALE_MS) {
            // rename is atomic: only one process wins; the others fail and retry mkdir
            const dead = `${lockDir}.stale-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            fs.renameSync(lockDir, dead);
            fs.rmSync(dead, { recursive: true, force: true });
          }
        } catch { /* lock vanished or someone else took it */ }
        if (Date.now() > deadline) throw new Error("Notion limiter lock timeout");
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
        // every caller gets its own slot, however long the queue; state > 60 s ahead is stale (clock jump / corrupt file) → reset
        const slot = next - t > 60_000 ? t : Math.max(t, next);
        wait = slot - t;
        fs.writeFileSync(stateFile, String(slot + interval));
      } finally {
        fs.rmSync(lockDir, { recursive: true, force: true });
      }
      await sleep(wait);
    },
  };
}
