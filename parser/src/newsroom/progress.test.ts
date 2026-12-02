import { describe, it, expect } from "vitest";
import { PROGRESS_KEY, recordProgress, resetProgress, statusFromRun, isProgressWrite } from "./progress";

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

  it("decides the run status from the progress", () => {
    expect(statusFromRun('{"startedAt":"t","writes":3,"errors":5}')).toBe("ok");
    expect(statusFromRun('{"startedAt":"t","writes":0,"errors":0}')).toBe("ok"); // nothing to do, nothing failed
    expect(statusFromRun('{"startedAt":"t","writes":0,"errors":2}')).toBe("fail:nowork");
    expect(statusFromRun(null)).toBe("fail:nowork"); // start never recorded: progress unknown
    expect(statusFromRun("garbage")).toBe("fail:nowork");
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
