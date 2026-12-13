import { describe, it, expect } from "vitest";
import { EMPTY_QUEUE, MAX_BATCH, dropBatch, enqueue, mskDay, nextBatch, parseQueue, settle } from "./queue";

const t0 = Date.parse("2026-12-13T10:00:00Z");
const m = (ref: string) => ({ key: "reader", ref });

describe("queue", () => {
  it("adds a mark once: not while pending, not once sent today", () => {
    let s = enqueue(EMPTY_QUEUE, m("p1"), t0);
    s = enqueue(s, m("p1"), t0 + 1);
    expect(s.pending.map((x) => x.ref)).toEqual(["p1"]);
    s = settle(s, nextBatch(s));
    expect(s).toMatchObject({ day: "2026-12-13", sent: ["reader|p1"], pending: [] });
    expect(enqueue(s, m("p1"), t0 + 2).pending).toEqual([]);
  });
  it("a new MSK day forgets what was sent and drops marks older than 3 days", () => {
    const s = { day: "2026-12-10", sent: ["reader|p1"], pending: [{ ...m("old"), at: t0 - 4 * 86_400_000 }, { ...m("p2"), at: t0 - 3600_000 }] };
    const r = enqueue(s, m("p1"), t0);
    expect(r.day).toBe("2026-12-13");
    expect(r.pending.map((x) => x.ref)).toEqual(["p2", "p1"]);
  });
  it("batches of at most MAX_BATCH; settle and drop remove only the batch", () => {
    let s = EMPTY_QUEUE;
    for (let i = 0; i < 25; i++) s = enqueue(s, m(`p${i}`), t0);
    const b = nextBatch(s);
    expect(b).toHaveLength(MAX_BATCH);
    expect(settle(s, b).pending).toHaveLength(5);
    expect(dropBatch(s, b)).toMatchObject({ sent: [], pending: expect.any(Array) });
    expect(dropBatch(s, b).pending).toHaveLength(5);
  });
  it("MSK day and a safe parse", () => {
    expect(mskDay(Date.parse("2026-12-13T21:30:00Z"))).toBe("2026-12-14");
    expect(parseQueue(null)).toEqual(EMPTY_QUEUE);
    expect(parseQueue("{bad")).toEqual(EMPTY_QUEUE);
    expect(parseQueue(JSON.stringify({ day: 1 }))).toEqual(EMPTY_QUEUE);
    const ok = { day: "2026-12-13", sent: ["a|b"], pending: [{ key: "reader", ref: "p1", at: t0 }] };
    expect(parseQueue(JSON.stringify(ok))).toEqual(ok);
  });
});
