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
    expect(toUsd(1000, "toString")).toBeNull();
  });
  it("knows the common poker currencies", () => {
    for (const c of ["MOP", "SGD", "NZD", "ILS", "ARS", "TWD", "HKD", "PHP", "KRW", "JPY", "CNY", "INR", "BRL", "MXN", "ZAR", "CZK", "PLN",
      "HUF", "SEK", "NOK", "DKK", "CHF", "CAD", "AUD", "GBP", "RUB", "BYN", "UAH", "KZT", "GEL", "AMD", "TRY", "AED"]) {
      expect(toUsd(1000, c), c).not.toBeNull();
    }
  });
  it("returns null for a missing amount", () => {
    expect(toUsd(null, "USD")).toBeNull();
  });
});
