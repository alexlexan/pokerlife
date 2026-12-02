import { describe, it, expect } from "vitest";
import { PROGRESS_KEY, recordProgress, resetProgress, statusFromRun, isProgressWrite, markDone, startedSince } from "./progress";

function store(initial: string | null = null, fail = false) {
  let value = initial;
  return {
    get value() { return value; },
    getState: async () => { if (fail) throw new Error("API down"); return value; },
    putState: async (k: string, v: string) => { expect(k).toBe(PROGRESS_KEY); value = v; },
  };
}
const now = () => new Date("2026-12-10T08:00:00.000Z");

describe("run progress", () => {
  it("lives under the newsroom: namespace", () => {
    expect(PROGRESS_KEY).toBe("newsroom:run-progress");
  });

  it("reset starts a fresh counter", async () => {
    const s = store('{"startedAt":"x","writes":9,"errors":1}');
    await resetProgress({ ...s, now });
    expect(JSON.parse(s.value!)).toEqual({ startedAt: "2026-12-10T08:00:00.000Z", writes: 0, errors: 0 });
  });

  it("counts writes and errors", async () => {
    const s = store('{"startedAt":"2026-12-10T07:00:00.000Z","writes":2,"errors":0}');
    await recordProgress("write", { ...s, now });
    await recordProgress("error", { ...s, now });
    expect(JSON.parse(s.value!)).toEqual({ startedAt: "2026-12-10T07:00:00.000Z", writes: 3, errors: 1 });
  });

  it("starts a counter when there is none (or it is garbage)", async () => {
    for (const init of [null, "garbage", '{"writes":"x"}']) {
      const s = store(init);
      await recordProgress("write", { ...s, now });
      expect(JSON.parse(s.value!)).toEqual({ startedAt: "2026-12-10T08:00:00.000Z", writes: 1, errors: 0 });
    }
  });

  it("never throws: a failed record must not fail the command", async () => {
    await expect(recordProgress("write", { ...store(null, true), now })).resolves.toBeUndefined();
  });

  it("decides the run status from the progress of THIS run", () => {
    const since = Date.parse("2026-12-10T07:00:00.000Z") / 1000;
    const p = (o: object) => JSON.stringify({ startedAt: "2026-12-10T07:00:01.000Z", writes: 0, errors: 0, ...o });
    // without the orchestrator's end-of-run marker the run stopped halfway, whatever it wrote
    expect(statusFromRun(p({ writes: 75, errors: 1 }), since)).toBe("fail:incomplete");
    expect(statusFromRun(p({ writes: 0, errors: 0 }), since)).toBe("fail:incomplete");
    expect(statusFromRun(p({ writes: 0, errors: 2 }), since)).toBe("fail:incomplete");
    expect(statusFromRun(p({ writes: 3, errors: 5, done: true }), since)).toBe("ok");
    expect(statusFromRun(p({ writes: 0, errors: 0, done: true }), since)).toBe("ok"); // reached the end, nothing to do
    expect(statusFromRun(p({ writes: 0, errors: 2, done: true }), since)).toBe("fail:nowork");
    // a counter marked by the older `heartbeat --status idle` reads as done
    expect(statusFromRun(p({ writes: 1, idle: true }), since)).toBe("ok");
    // a previous run's progress (this run's start never recorded) proves nothing
    expect(statusFromRun(p({ startedAt: "2026-12-10T06:59:59.000Z", writes: 9 }), since)).toBe("fail:nowork");
    expect(statusFromRun(p({ startedAt: "t", writes: 9 }), since)).toBe("fail:nowork");
    expect(statusFromRun(null, since)).toBe("fail:nowork");
    expect(statusFromRun("garbage", since)).toBe("fail:nowork");
  });

  it("startedSince: progress started at/after the epoch", () => {
    const since = Date.parse("2026-12-10T07:00:00.000Z") / 1000;
    expect(startedSince('{"startedAt":"2026-12-10T07:00:00.500Z","writes":0,"errors":0}', since)).toBe(true);
    expect(startedSince('{"startedAt":"2026-12-10T06:00:00.000Z","writes":0,"errors":0}', since)).toBe(false);
    expect(startedSince(null, since)).toBe(false);
  });

  it("done marks the current counter, keeps it on later writes, never creates one", async () => {
    const s = store('{"startedAt":"2026-12-10T07:00:00.000Z","writes":0,"errors":0}');
    await markDone({ ...s, now });
    expect(JSON.parse(s.value!)).toEqual({ startedAt: "2026-12-10T07:00:00.000Z", writes: 0, errors: 0, done: true });
    await recordProgress("write", { ...s, now });
    expect(JSON.parse(s.value!)).toMatchObject({ writes: 1, done: true });
    const empty = store(null);
    await expect(markDone({ ...empty, now })).rejects.toThrow(/no run progress/);
    expect(empty.value).toBeNull();
  });

  it("knows which commands are content writes", () => {
    for (const c of ["cards create", "cards update", "cards publish", "posts edit", "players results-add", "players upsert", "festivals sync", "media upload", "lessons add"]) {
      expect(isProgressWrite(c)).toBe(true);
    }
    for (const c of ["cards claim", "cards list", "posts get", "notion cleanup", "notion digest", "heartbeat", "state set", "scout mark"]) {
      expect(isProgressWrite(c)).toBe(false);
    }
  });
});
