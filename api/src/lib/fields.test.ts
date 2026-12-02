// api/src/lib/fields.test.ts
import { describe, it, expect } from "vitest";
import { parseFields, oneOf } from "./fields";

const spec = {
  name: "string",
  n: "number",
  k: "int",
  on: "bool",
  at: "date",
  tags: "strings",
  mode: oneOf(["A", "B"] as const),
} as const;

describe("parseFields", () => {
  it("keeps only whitelisted, provided fields and converts dates", () => {
    const r = parseFields(
      { name: "x", n: 1.5, k: 2, on: true, at: "2026-11-30T10:00:00Z", tags: ["a"], mode: "B", hack: 1 },
      spec,
    );
    expect(r).toEqual({
      data: { name: "x", n: 1.5, k: 2, on: true, at: new Date("2026-11-30T10:00:00Z"), tags: ["a"], mode: "B" },
    });
  });

  it("passes explicit null through, but null strings[] becomes []", () => {
    expect(parseFields({ name: null, tags: null }, spec)).toEqual({ data: { name: null, tags: [] } });
  });

  it("skips undefined", () => {
    expect(parseFields({}, spec)).toEqual({ data: {} });
  });

  it.each([
    [{ n: "1" }, "n must be a number"],
    [{ k: -1 }, "k must be a non-negative integer"],
    [{ on: "yes" }, "on must be a boolean"],
    [{ at: "nope" }, "at must be an ISO date"],
    [{ tags: ["a", 1] }, "tags must be an array of strings"],
    [{ mode: "C" }, "mode must be one of A, B"],
  ])("rejects %j", (body, error) => {
    expect(parseFields(body, spec)).toEqual({ error });
  });

  it("rejects null on nonNull fields only", () => {
    expect(parseFields({ n: null }, spec, ["n"])).toEqual({ error: "n cannot be null" });
    expect(parseFields({ n: null }, spec)).toEqual({ data: { n: null } });
  });

  it("requires ISO dates", () => {
    expect(parseFields({ at: "2026" }, spec)).toEqual({ error: "at must be an ISO date" });
    expect(parseFields({ at: "March 7" }, spec)).toEqual({ error: "at must be an ISO date" });
    expect(parseFields({ at: "2026-13-45" }, spec)).toEqual({ error: "at must be an ISO date" });
    expect(parseFields({ at: "2026-12-03T12:00:00" }, spec)).toEqual({ error: "at must be an ISO date" });
    expect(parseFields({ at: "2026-12-03T12:00:00+03:00" }, spec)).toEqual({ data: { at: new Date("2026-12-03T09:00:00Z") } });
    expect(parseFields({ at: "2026-11-29" }, spec)).toEqual({ data: { at: new Date("2026-11-29") } });
    expect(parseFields({ at: "2026-11-29T10:00:00Z" }, spec)).toEqual({ data: { at: new Date("2026-11-29T10:00:00Z") } });
  });

  it("rejects ints above Postgres INTEGER", () => {
    expect(parseFields({ k: 2147483648 }, spec)).toEqual({ error: "k must be a non-negative integer" });
    expect(parseFields({ k: 2147483647 }, spec)).toEqual({ data: { k: 2147483647 } });
  });
});

describe("currency kind", () => {
  const cur = { c: "currency" } as const;
  it("trims and uppercases a known ISO code", () => {
    expect(parseFields({ c: " eur " }, cur)).toEqual({ data: { c: "EUR" } });
    expect(parseFields({ c: "USD" }, cur)).toEqual({ data: { c: "USD" } });
  });
  it("passes null through (clears)", () => {
    expect(parseFields({ c: null }, cur)).toEqual({ data: { c: null } });
  });
  it("accepts any 3-letter code, even one missing from the FX table (its prizeUsd is then null)", () => {
    expect(parseFields({ c: " xof" }, cur)).toEqual({ data: { c: "XOF" } });
  });
  it.each([["$"], ["EURO"], ["E1R"], [""], [5]])("rejects %j", (v) => {
    const r = parseFields({ c: v }, cur);
    expect(r).toEqual({ error: expect.stringMatching(/^c must be a 3-letter ISO currency code/) });
  });
});
