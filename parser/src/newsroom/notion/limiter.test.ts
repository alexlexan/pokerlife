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

  it("does not wait for state far in the future (backwards clock / corrupt file)", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lim-"));
    fs.writeFileSync(path.join(dir, "next"), String(1_000_000 + 3_600_000));
    const waits: number[] = [];
    const lim = createFileLimiter({ dir, ratePerSec: 3, now: () => 1_000_000, sleep: async (ms) => { waits.push(ms); } });
    await lim.acquire();
    expect(waits[0]).toBeLessThanOrEqual((1000 / 3) * 10 + 1);
  });

  it("recovers from a stale lock (10 s threshold)", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lim-"));
    fs.mkdirSync(path.join(dir, "lock"));
    const old = new Date(Date.now() - 11_000);
    fs.utimesSync(path.join(dir, "lock"), old, old);
    const lim = createFileLimiter({ dir, ratePerSec: 3, sleep: async () => {} });
    await lim.acquire();
    expect(fs.readdirSync(dir).filter((n) => n.startsWith("lock"))).toEqual([]);
  });

  it("never hands two callers the same slot, however long the queue", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lim-"));
    const waits: number[] = [];
    const lim = createFileLimiter({ dir, ratePerSec: 3, now: () => 1_000_000, sleep: async (ms) => { waits.push(ms); } });
    for (let i = 0; i < 25; i++) await lim.acquire();
    expect(new Set(waits.map(Math.round)).size).toBe(25);
    expect(Math.round(waits[24])).toBe(8000); // 24 × 333 ms
  });

  it("resets state more than 60 s in the future (clock jump) instead of waiting for it", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lim-"));
    fs.writeFileSync(path.join(dir, "next"), String(1_000_000 + 61_000));
    const waits: number[] = [];
    const lim = createFileLimiter({ dir, ratePerSec: 3, now: () => 1_000_000, sleep: async (ms) => { waits.push(ms); } });
    await lim.acquire();
    await lim.acquire();
    expect(waits.map(Math.round)).toEqual([0, 333]);
  });
});
