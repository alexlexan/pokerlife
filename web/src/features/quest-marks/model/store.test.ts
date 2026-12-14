import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { addMark, flushMarks, resultFor } from "./store";

const mem = new Map<string, string>();
const queue = () => JSON.parse(mem.get("pl:quest-marks:google:1") ?? "null") as { pending: unknown[]; sent: string[] };
const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
const result = { key: "reader", ref: "p1", status: "counted", progress: 1, target: 20, tier: 0, points: 0, today: 1, dailyCap: 30, retryIn: 0 };

beforeEach(() => {
  mem.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) });
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
});
afterEach(() => vi.unstubAllGlobals());

describe("quest marks store", () => {
  it("a plain POST; an answer settles the batch and is kept for the plate", async () => {
    addMark("google:1", { key: "reader", ref: "p1" });
    const f = reply(200, { results: [result] });
    vi.stubGlobal("fetch", f);
    expect((await flushMarks("google:1", "tok")).state).toBe("sent");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/me\/quests\/marks$/);
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ items: [{ key: "reader", ref: "p1" }] }) });
    expect(queue()).toMatchObject({ pending: [], sent: ["reader|p1"] });
    expect(resultFor("reader", "p1")?.status).toBe("counted");
    expect((await flushMarks("google:1", "tok")).state).toBe("idle");
  });
  it("night: the start mark goes with start: true, the final one without; a final answered too_fast stays queued", async () => {
    addMark("google:1", { key: "night-session", ref: "s:s1", id: "night-session|s:s1#start" });
    addMark("google:1", { key: "night-session", ref: "s:s1" });
    const base = { ...result, key: "night-session", ref: "s:s1", target: 1, dailyCap: 1, today: 0, progress: 0 };
    const f = reply(200, { results: [{ ...base, status: "started" }, { ...base, status: "too_fast", retryIn: 300 }] });
    vi.stubGlobal("fetch", f);
    await flushMarks("google:1", "tok");
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ items: [
      { key: "night-session", ref: "s:s1", start: true }, { key: "night-session", ref: "s:s1" },
    ] });
    expect(queue()).toMatchObject({ pending: [{ key: "night-session", ref: "s:s1" }], sent: ["night-session|s:s1#start"] });
  });
  it("offline, 401, 429 or 5xx: the batch stays queued for the next flush", async () => {
    addMark("google:1", { key: "reader", ref: "p2" });
    for (const f of [vi.fn(async () => { throw new TypeError("offline"); }), reply(401, {}), reply(429, {}), reply(503, {})]) {
      vi.stubGlobal("fetch", f);
      expect((await flushMarks("google:1", "tok")).state).toBe("retry");
      expect(queue().pending).toHaveLength(1);
    }
  });
  it("too_fast: kept, and the next flush right away sends nothing (no tight loop)", async () => {
    addMark("google:1", { key: "reader", ref: "p4" });
    const f = reply(200, { results: [{ ...result, ref: "p4", status: "too_fast", retryIn: 9 }] });
    vi.stubGlobal("fetch", f);
    expect((await flushMarks("google:1", "tok")).state).toBe("sent");
    expect(queue()).toMatchObject({ pending: [{ key: "reader", ref: "p4" }], sent: [] });
    expect((await flushMarks("google:1", "tok")).state).toBe("idle");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("400 / 403: dropped for good", async () => {
    addMark("google:1", { key: "reader", ref: "p3" });
    vi.stubGlobal("fetch", reply(403, { error: "banned" }));
    expect((await flushMarks("google:1", "tok")).state).toBe("sent");
    expect(queue()).toMatchObject({ pending: [], sent: [] });
  });
});
