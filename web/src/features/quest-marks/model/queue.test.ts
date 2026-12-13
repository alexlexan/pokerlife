import { describe, it, expect } from "vitest";
import { EMPTY_QUEUE, MAX_BATCH, RETRY_MIN_MS, dropBatch, enqueue, nextBatch, parseQueue, settle, utcDay } from "./queue";

const t0 = Date.parse("2026-12-13T10:00:00Z");
const m = (ref: string) => ({ key: "reader", ref });

describe("queue", () => {
  it("adds a mark once: not while pending, not once sent today", () => {
    let s = enqueue(EMPTY_QUEUE, m("p1"), t0);
    s = enqueue(s, m("p1"), t0 + 1);
    expect(s.pending.map((x) => x.ref)).toEqual(["p1"]);
    s = settle(s, nextBatch(s, t0), [], t0);
    expect(s).toMatchObject({ day: "2026-12-13", sent: ["reader|p1"], pending: [] });
    expect(enqueue(s, m("p1"), t0 + 2).pending).toEqual([]);
  });
  it("a new UTC day forgets what was sent and drops marks older than 3 days", () => {
    const s = { day: "2026-12-10", sent: ["reader|p1"], pending: [{ ...m("old"), at: t0 - 4 * 86_400_000 }, { ...m("p2"), at: t0 - 3600_000 }] };
    const r = enqueue(s, m("p1"), t0);
    expect(r.day).toBe("2026-12-13");
    expect(r.pending.map((x) => x.ref)).toEqual(["p2", "p1"]);
  });
  it("batches of at most MAX_BATCH; settle and drop remove only the batch", () => {
    let s = EMPTY_QUEUE;
    for (let i = 0; i < 25; i++) s = enqueue(s, m(`p${i}`), t0);
    const b = nextBatch(s, t0);
    expect(b).toHaveLength(MAX_BATCH);
    expect(settle(s, b, [], t0).pending).toHaveLength(5);
    expect(dropBatch(s, b)).toMatchObject({ sent: [], pending: expect.any(Array) });
    expect(dropBatch(s, b).pending).toHaveLength(5);
  });
  it("too_fast stays pending, not resent before retryIn (at least one timer flush); the rest settle", () => {
    let s = enqueue(enqueue(EMPTY_QUEUE, m("p1"), t0), m("p2"), t0);
    const r = (ref: string, status: string, retryIn = 0) => ({ key: "reader", ref, status, retryIn });
    s = settle(s, nextBatch(s, t0), [r("p1", "counted"), r("p2", "too_fast", 7)], t0);
    expect(s.sent).toEqual(["reader|p1"]);
    expect(s.pending).toEqual([{ key: "reader", ref: "p2", at: t0, after: t0 + RETRY_MIN_MS }]);
    expect(nextBatch(s, t0 + 1)).toEqual([]); // a new mark's flush doesn't resend it
    expect(nextBatch(s, t0 + RETRY_MIN_MS).map((x) => x.ref)).toEqual(["p2"]);
    expect(enqueue(s, m("p2"), t0 + 2).pending).toHaveLength(1); // not queued twice
    const slow = settle(s, nextBatch(s, t0 + RETRY_MIN_MS), [r("p2", "too_fast", 120)], t0 + RETRY_MIN_MS);
    expect(slow.pending[0].after).toBe(t0 + RETRY_MIN_MS + 120_000);
    const done = settle(slow, nextBatch(slow, t0 + 200_000), [r("p2", "counted")], t0 + 200_000);
    expect(done).toMatchObject({ pending: [], sent: ["reader|p1", "reader|p2"] });
  });
  it("UTC day and a safe parse", () => {
    expect(utcDay(Date.parse("2026-12-13T23:59:59.999Z"))).toBe("2026-12-13");
    expect(utcDay(Date.parse("2026-12-14T00:00:00Z"))).toBe("2026-12-14");
    expect(parseQueue(null)).toEqual(EMPTY_QUEUE);
    expect(parseQueue("{bad")).toEqual(EMPTY_QUEUE);
    expect(parseQueue(JSON.stringify({ day: 1 }))).toEqual(EMPTY_QUEUE);
    const ok = { day: "2026-12-13", sent: ["a|b"], pending: [{ key: "reader", ref: "p1", at: t0 }] };
    expect(parseQueue(JSON.stringify(ok))).toEqual(ok);
    const later = { ...ok, pending: [{ key: "reader", ref: "p1", at: t0, after: t0 + 1 }, { key: "reader", ref: "p2", at: t0, after: "x" }] };
    expect(parseQueue(JSON.stringify(later)).pending.map((x) => x.ref)).toEqual(["p1"]);
  });
});

describe("queue ids («Зритель»: one per broadcast)", () => {
  const v = (startedAt: string) => ({ key: "viewer", ref: "s1", id: `viewer|s1@${startedAt}` });
  it("a second broadcast of the same channel on the same UTC day is queued and sent; only key and ref are the mark", () => {
    let s = enqueue(EMPTY_QUEUE, v("01:00"), t0);
    s = settle(s, nextBatch(s, t0), [{ key: "viewer", ref: "s1", status: "counted", retryIn: 0 }], t0);
    expect(s.sent).toEqual(["viewer|s1@01:00"]);
    expect(enqueue(s, v("01:00"), t0 + 1).pending).toEqual([]);
    s = enqueue(s, v("09:00"), t0 + 2);
    expect(s.pending).toEqual([{ key: "viewer", ref: "s1", at: t0 + 2, id: "viewer|s1@09:00" }]);
    expect(parseQueue(JSON.stringify(s))).toEqual(s);
  });
  it("two marks of one key|ref settle by their place in the batch", () => {
    let s = enqueue(enqueue(EMPTY_QUEUE, v("01:00"), t0), v("09:00"), t0);
    const r = (status: string, retryIn = 0) => ({ key: "viewer", ref: "s1", status, retryIn });
    s = settle(s, nextBatch(s, t0), [r("counted"), r("too_fast", 60)], t0);
    expect(s.sent).toEqual(["viewer|s1@01:00"]);
    expect(s.pending).toEqual([{ key: "viewer", ref: "s1", at: t0, id: "viewer|s1@09:00", after: t0 + 60_000 }]);
  });
});

describe("queue: night start and final mark", () => {
  it("the start (`started`, final) and the final mark of one ref are queued and sent apart", () => {
    const start = { key: "night-session", ref: "s:s1", id: "night-session|s:s1#start" };
    let s = enqueue(EMPTY_QUEUE, start, t0);
    s = settle(s, nextBatch(s, t0), [{ key: "night-session", ref: "s:s1", status: "started", retryIn: 0 }], t0);
    expect(s).toMatchObject({ sent: ["night-session|s:s1#start"], pending: [] });
    s = enqueue(s, { key: "night-session", ref: "s:s1" }, t0 + 300_000);
    expect(nextBatch(s, t0 + 300_000)).toEqual([{ key: "night-session", ref: "s:s1", at: t0 + 300_000 }]);
  });
});
