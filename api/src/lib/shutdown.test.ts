import { describe, it, expect, vi } from "vitest";
import { gracefulShutdown, SHUTDOWN_TIMEOUT_MS } from "./shutdown";

const later = (ms: number, log: string[], name: string) => () =>
  new Promise<void>((r) => setTimeout(() => {
    log.push(name);
    r();
  }, ms));

describe("SHUTDOWN_TIMEOUT_MS", () => {
  it("leaves room inside Docker's default 10 s stop grace (then SIGKILL) to close the DB", () => {
    expect(SHUTDOWN_TIMEOUT_MS).toBe(8_000);
  });
});

describe("gracefulShutdown", () => {
  it("closes the server and stops the jobs before disconnecting the database", async () => {
    const log: string[] = [];
    const result = await gracefulShutdown({
      closeServer: later(20, log, "server"),
      stopJobs: later(10, log, "jobs"),
      disconnect: later(0, log, "db"),
      timeoutMs: 1000,
    });
    expect(log).toEqual(["jobs", "server", "db"]);
    expect(result).toEqual({ timedOut: false });
  });

  it("gives up waiting after the timeout, forces the rest and still disconnects", async () => {
    const log: string[] = [];
    const force = vi.fn();
    const result = await gracefulShutdown({
      closeServer: () => new Promise<void>(() => {}), // a connection that never ends
      stopJobs: later(0, log, "jobs"),
      disconnect: later(0, log, "db"),
      onTimeout: force,
      timeoutMs: 30,
    });
    expect(result).toEqual({ timedOut: true });
    expect(force).toHaveBeenCalledOnce();
    expect(log).toEqual(["jobs", "db"]);
  });

  it("a failing step does not skip the disconnect", async () => {
    const log: string[] = [];
    const result = await gracefulShutdown({
      closeServer: () => Promise.reject(new Error("not running")),
      stopJobs: later(0, log, "jobs"),
      disconnect: later(0, log, "db"),
      timeoutMs: 100,
      warn: () => {},
    });
    expect(log).toEqual(["jobs", "db"]);
    expect(result).toEqual({ timedOut: false });
  });
});
