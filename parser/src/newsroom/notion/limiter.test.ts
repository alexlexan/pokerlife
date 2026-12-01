import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { createFileLimiter } from "./limiter";

describe("createFileLimiter", () => {
  it("spaces requests 1/rate apart across limiter instances sharing a dir", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lim-"));
    let clock = 1_000_000;
    const waits: number[] = [];
    const opts = { dir, ratePerSec: 3, now: () => clock, sleep: async (ms: number) => { waits.push(ms); } };
    const a = createFileLimiter(opts);
    const b = createFileLimiter(opts); // a second CLI process
    await a.acquire();
    await b.acquire();
    await a.acquire();
    expect(waits.map(Math.round)).toEqual([0, 333, 667]);
    clock += 5_000; // idle for a while → no wait
    await b.acquire();
    expect(Math.round(waits[3])).toBe(0);
  });

  it("removes a stale lock left by a crashed process", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lim-"));
    fs.mkdirSync(path.join(dir, "lock"));
    const old = new Date(Date.now() - 60_000);
    fs.utimesSync(path.join(dir, "lock"), old, old);
    const lim = createFileLimiter({ dir, ratePerSec: 3, sleep: async () => {} });
    await expect(lim.acquire()).resolves.toBeUndefined();
  });
});
