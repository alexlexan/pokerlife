import { describe, expect, it } from "vitest";
import { buildQueries, QUERY_FILTERS, QUERY_MAX } from "./query";

describe("buildQueries", () => {
  it("packs accounts into OR-groups under the length limit, in order", () => {
    const handles = Array.from({ length: 111 }, (_, i) => `handle_${String(i).padStart(3, "0")}xx`);
    const qs = buildQueries(handles);
    expect(qs.every((q) => q.length <= QUERY_MAX && q.endsWith(QUERY_FILTERS))).toBe(true);
    const back = qs.flatMap((q) => [...q.matchAll(/from:(\w+)/g)].map((m) => m[1]));
    expect(back).toEqual(handles);
    expect(qs.length).toBeLessThanOrEqual(6);
  });
  it("renders one group and skips invalid handles", () => {
    expect(buildQueries(["wsop", "bad handle", "pokernews"])).toEqual([`(from:wsop OR from:pokernews) ${QUERY_FILTERS}`]);
    expect(buildQueries([])).toEqual([]);
  });
});
