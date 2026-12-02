import { describe, it, expect } from "vitest";
import { toUsd } from "./fx";

describe("toUsd", () => {
  it("passes USD through and converts known currencies", () => {
    expect(toUsd(1000, "USD")).toBe(1000);
    expect(toUsd(1000, null)).toBe(1000);           // legacy rows: USD
    expect(toUsd(1000, "EUR")).toBeGreaterThan(1000);
    expect(toUsd(1000, "rub")).toBeLessThan(1000);  // case-insensitive
  });
  it("returns null for an unknown currency instead of guessing", () => {
    expect(toUsd(1000, "XYZ")).toBeNull();
  });
  it("returns null for a missing amount", () => {
    expect(toUsd(null, "USD")).toBeNull();
  });
});

import { isKnownCurrency } from "./fx";
describe("isKnownCurrency", () => {
  it("knows the FX table codes only (upper case)", () => {
    expect(isKnownCurrency("USD")).toBe(true);
    expect(isKnownCurrency("EUR")).toBe(true);
    expect(isKnownCurrency("XYZ")).toBe(false);
    expect(isKnownCurrency("eur")).toBe(false);
    expect(isKnownCurrency("toString")).toBe(false);
  });
});
