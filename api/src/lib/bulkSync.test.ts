import { describe, it, expect } from "vitest";
import { changedFields, duplicateEventError, matchConflictError, matchEvents } from "./bulkSync";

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

describe("duplicateEventError", () => {
  it("passes distinct slugs and externalIds (several without externalId are fine)", () => {
    expect(duplicateEventError([{ slug: "a", externalId: "x1" }, { slug: "b" }, { slug: "c", externalId: null }])).toBeNull();
  });
  it("rejects a repeated slug or externalId", () => {
    expect(duplicateEventError([{ slug: "a" }, { slug: "a", externalId: "x2" }])).toBe("duplicate event slug a in one payload");
    expect(duplicateEventError([{ slug: "a", externalId: "x1" }, { slug: "b", externalId: "x1" }])).toBe(
      "duplicate event externalId x1 in one payload",
    );
  });
});

describe("matchConflictError", () => {
  const rows = [
    { id: "1", slug: "a", externalId: "x1" },
    { id: "2", slug: "b", externalId: null },
  ];
  const check = (incoming: { slug: string; externalId?: string | null }[]) =>
    matchConflictError(incoming, matchEvents(incoming, rows));
  it("passes matches by externalId, by slug with the same or a missing externalId, and new events", () => {
    expect(check([{ slug: "renamed", externalId: "x1" }, { slug: "b", externalId: "x5" }, { slug: "new", externalId: "x9" }])).toBeNull();
    expect(check([{ slug: "a" }, { slug: "a2", externalId: null }])).toBeNull();
  });
  it("rejects a slug match whose stored externalId differs from the incoming one", () => {
    expect(check([{ slug: "a", externalId: "other" }])).toBe("event a already has externalId x1 (got other)");
  });
  it("rejects two incoming events resolving to the same stored row", () => {
    expect(check([{ slug: "renamed", externalId: "x1" }, { slug: "a" }])).toBe("events renamed and a both match stored event a");
  });
});
