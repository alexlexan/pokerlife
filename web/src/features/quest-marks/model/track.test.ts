import { describe, expect, it } from "vitest";
import { trackFor, trackTick } from "./track";

const reader = { key: "reader" as const, ref: "p1", dwellMs: 2000 };

describe("trackFor / trackTick", () => {
  it("keeps the visible time when the same targets come again (my quests refetched)", () => {
    let t = trackFor(null, "reader|p1");
    trackTick(t, [reader], 0, true, false);
    trackTick(t, [reader], 1000, true, false);
    t = trackFor(t, "reader|p1"); // the interval restarted with new taken quests
    expect(trackTick(t, [reader], 2000, true, false)).toEqual([reader]);
    expect(trackTick(t, [reader], 3000, true, false)).toEqual([]); // queued once
  });
  it("starts afresh for other targets", () => {
    const t = trackFor(null, "reader|p1");
    trackTick(t, [reader], 0, true, false);
    trackTick(t, [reader], 1500, true, false);
    const next = trackFor(t, "reader|p2");
    expect(next).not.toBe(t);
    expect(next.dwell.size).toBe(0);
  });
  it("a sentinel target also needs the end of the text seen", () => {
    const t = trackFor(null, "reader|p1");
    const r = { ...reader, sentinel: true };
    trackTick(t, [r], 0, true, false);
    expect(trackTick(t, [r], 2000, true, false)).toEqual([]);
    expect(trackTick(t, [r], 3000, true, true)).toEqual([r]);
  });
});

describe("night targets («Ночная сессия»)", () => {
  const night = { key: "night-session" as const, ref: "s:s1", night: true, dwellMs: 2000 };
  it("a start mark at once (its own dedupe id), the final mark after the dwell", () => {
    const t = trackFor(null, "night-session|s:s1");
    expect(trackTick(t, [night], 0, true, false)).toEqual([{ key: "night-session", ref: "s:s1", night: true, id: "night-session|s:s1#start" }]);
    expect(trackTick(t, [night], 1000, true, false)).toEqual([]);
    expect(trackTick(t, [night], 2000, true, false)).toEqual([night]);
    expect(trackTick(t, [night], 3000, true, false)).toEqual([]);
  });
});
