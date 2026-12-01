import { describe, it, expect } from "vitest";
import { changedFields, matchEvents } from "./bulkSync";

describe("changedFields", () => {
  it("keeps only fields whose value differs from the stored row", () => {
    const row = { nameEn: "Main", buyIn: 100, startDate: new Date("2026-12-01T12:00:00Z"), reEntry: null };
    expect(changedFields({ nameEn: "Main", buyIn: 150, startDate: new Date("2026-12-01T12:00:00Z") }, row)).toEqual({ buyIn: 150 });
  });
  it("compares dates by instant and treats null vs value as a change", () => {
    const row = { startDate: new Date("2026-12-01T12:00:00Z"), reEntry: null as boolean | null };
    expect(changedFields({ startDate: new Date("2026-12-02T12:00:00Z"), reEntry: true }, row)).toEqual({
      startDate: new Date("2026-12-02T12:00:00Z"),
      reEntry: true,
    });
    expect(changedFields({ reEntry: null }, row)).toEqual({});
  });
  it("ignores undefined values (field not sent)", () => {
    expect(changedFields({ buyIn: undefined }, { buyIn: 100 })).toEqual({});
  });
});

describe("matchEvents", () => {
  const rows = [
    { id: "1", slug: "a", externalId: "x1" },
    { id: "2", slug: "b", externalId: null },
  ];
  it("matches by externalId first, then by slug", () => {
    const out = matchEvents(
      [
        { slug: "renamed", externalId: "x1" },
        { slug: "b", externalId: null },
        { slug: "new", externalId: "x9" },
      ],
      rows,
    );
    expect(out.map((r) => r?.id ?? null)).toEqual(["1", "2", null]);
  });
  it("falls back to slug when the externalId is unknown", () => {
    expect(matchEvents([{ slug: "a", externalId: "other" }], rows)[0]?.id).toBe("1");
  });
});
