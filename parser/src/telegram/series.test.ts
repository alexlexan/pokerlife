// parser/src/telegram/series.test.ts
import { describe, it, expect } from "vitest";
import { planSeries, SERIES_MAX } from "./series";

const T0 = Date.parse("2026-12-15T13:00:00Z");
const min = (n: number) => new Date(T0 + n * 60_000);
const m = (id: number, atMin: number, isVideoNote = false) => ({ id: String(id), date: min(atMin), isVideoNote });

describe("planSeries", () => {
  it("joins messages with pauses up to 5 min; a longer pause starts a new series", () => {
    const msgs = [m(1, 0), m(2, 1), m(3, 6), m(4, 20), m(5, 21.5)];
    const { seriesOf, holdFrom } = planSeries(msgs, min(60));
    expect(Object.fromEntries(seriesOf)).toEqual({ "1": "1", "2": "1", "3": "1", "4": "4", "5": "4" });
    expect(holdFrom).toBeNull();
  });

  it("a single message is no series", () => {
    const { seriesOf } = planSeries([m(1, 0), m(2, 10)], min(60));
    expect(seriesOf.size).toBe(0);
  });

  it("holds the last series while the channel has not been quiet 5 min", () => {
    const msgs = [m(1, 0), m(2, 20), m(3, 22)];
    expect(planSeries(msgs, min(26)).holdFrom).toBe(1);
    expect(planSeries(msgs, min(27)).holdFrom).toBeNull();
  });

  it("holds a fresh single message too: the next one may join it", () => {
    expect(planSeries([m(1, 0), m(2, 30)], min(31)).holdFrom).toBe(1);
  });

  it("video notes are not part of a series and do not break it; held with the open series", () => {
    const msgs = [m(1, 0), m(2, 1, true), m(3, 2)];
    const plan = planSeries(msgs, min(3));
    expect(Object.fromEntries(plan.seriesOf)).toEqual({ "1": "1", "3": "1" });
    expect(plan.holdFrom).toBe(0);
    expect(planSeries([m(1, 0, true)], min(1)).holdFrom).toBeNull();
  });

  it("closes a series at SERIES_MAX messages, even while the channel keeps posting", () => {
    const msgs = Array.from({ length: SERIES_MAX + 2 }, (_, i) => m(i + 1, i));
    const plan = planSeries(msgs, min(SERIES_MAX + 1));
    expect(plan.seriesOf.get(String(SERIES_MAX))).toBe("1");
    expect(plan.seriesOf.get(String(SERIES_MAX + 1))).toBe(String(SERIES_MAX + 1));
    expect(plan.holdFrom).toBe(SERIES_MAX);
  });

  it("nothing to plan", () => {
    expect(planSeries([], min(0))).toEqual({ seriesOf: new Map(), holdFrom: null });
  });
});
