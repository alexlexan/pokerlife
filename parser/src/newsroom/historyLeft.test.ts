// parser/src/newsroom/historyLeft.test.ts
import { describe, it, expect } from "vitest";
import { clearHistoryLeft, historyLeftList, markHistoryLeft, parseHistoryLeft } from "./historyLeft";

const now = new Date("2026-12-12T18:00:00Z");

describe("history-left map", () => {
  it("parses JSON, garbage → empty, bad entries dropped", () => {
    expect(parseHistoryLeft(null)).toEqual({});
    expect(parseHistoryLeft("[1]")).toEqual({});
    expect(parseHistoryLeft('{"a":{"note":"online: всё","at":"2026-12-12T00:00:00.000Z"},"b":5}'))
      .toEqual({ a: { note: "online: всё", at: "2026-12-12T00:00:00.000Z" } });
  });
  it("marks a slug and drops slugs no longer in the index (replace: the whole note)", () => {
    const m = markHistoryLeft({ a: { note: "x", at: "2026-12-01T00:00:00.000Z" }, gone: { note: "y", at: "2026-12-01T00:00:00.000Z" } },
      "a", "  live: до   2026-03-12 ", now, ["a"], { replace: true });
    expect(m).toEqual({ a: { note: "live: до 2026-03-12", at: now.toISOString() } });
  });
  it("adds a new gap to the earlier note (deduped) unless replace", () => {
    const m = { a: { note: "online: всё", at: "2026-12-01T00:00:00.000Z" } };
    expect(markHistoryLeft(m, "a", "live: с 2026-11-01; online: всё", now).a.note).toBe("online: всё; live: с 2026-11-01");
    expect(markHistoryLeft(m, "a", "live: с 2026-11-01", now, undefined, { replace: true }).a.note).toBe("live: с 2026-11-01");
  });
  it("needs a note", () => {
    expect(() => markHistoryLeft({}, "a", "  ", now)).toThrow(/--note/);
  });
  it("clears a slug and lists the oldest first", () => {
    const m = { b: { note: "1", at: "2026-12-10T00:00:00.000Z" }, a: { note: "2", at: "2026-12-11T00:00:00.000Z" }, c: { note: "3", at: "2026-12-09T00:00:00.000Z" } };
    expect(historyLeftList(clearHistoryLeft(m, "c")).map((x) => x.slug)).toEqual(["b", "a"]);
  });
});
