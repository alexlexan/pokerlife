import { describe, expect, it, vi } from "vitest";
import { serialTask } from "./serialTask";

describe("serialTask", () => {
  it("skips a call while the previous run is going", async () => {
    let release!: () => void;
    const fn = vi.fn(() => new Promise<void>((r) => { release = r; }));
    const t = serialTask("t", fn);
    const first = t.run();
    await t.run();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(t.busy).toBe(true);
    release();
    await first;
    expect(t.busy).toBe(false);
    void t.run();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("swallows errors and frees the slot", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const t = serialTask("t", () => Promise.reject(new Error("boom")));
    await expect(t.run()).resolves.toBeUndefined();
    expect(t.busy).toBe(false);
    err.mockRestore();
  });

  it("after stop() no new run starts", async () => {
    const fn = vi.fn(async () => {});
    const t = serialTask("t", fn);
    t.stop();
    await t.run();
    expect(fn).not.toHaveBeenCalled();
  });

  it("idle waits for the current run", async () => {
    let done = false;
    const t = serialTask("t", async () => { await new Promise((r) => setTimeout(r, 5)); done = true; });
    void t.run();
    await t.idle();
    expect(done).toBe(true);
  });
});
