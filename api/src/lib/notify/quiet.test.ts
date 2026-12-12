import { describe, it, expect } from "vitest";
import { inQuiet, localMinutes, quietSendAfter, validTimezone } from "./quiet";

const at = (iso: string) => new Date(iso);

describe("localMinutes", () => {
  it("minutes from local midnight in the zone", () => {
    expect(localMinutes(at("2026-12-12T21:30:00Z"), "Europe/Moscow")).toBe(30); // 00:30 MSK
    expect(localMinutes(at("2026-12-12T21:30:00Z"), "UTC")).toBe(21 * 60 + 30);
    expect(localMinutes(at("2026-12-12T00:00:00Z"), "Asia/Kolkata")).toBe(5 * 60 + 30);
  });
});

describe("inQuiet", () => {
  it("from == to: no quiet hours", () => {
    expect(inQuiet(0, 0, 0)).toBe(false);
    expect(inQuiet(600, 600, 600)).toBe(false);
  });
  it("same-day window [from, to)", () => {
    expect(inQuiet(0, 0, 540)).toBe(true);
    expect(inQuiet(539, 0, 540)).toBe(true);
    expect(inQuiet(540, 0, 540)).toBe(false);
    expect(inQuiet(1439, 0, 540)).toBe(false);
  });
  it("wraps past midnight", () => {
    expect(inQuiet(23 * 60, 22 * 60, 8 * 60)).toBe(true);
    expect(inQuiet(60, 22 * 60, 8 * 60)).toBe(true);
    expect(inQuiet(8 * 60, 22 * 60, 8 * 60)).toBe(false);
    expect(inQuiet(12 * 60, 22 * 60, 8 * 60)).toBe(false);
  });
});

describe("quietSendAfter", () => {
  const s = (quietFrom: number, quietTo: number, timezone = "Europe/Moscow") => ({ quietFrom, quietTo, timezone });

  it("outside quiet hours: now", () => {
    const now = at("2026-12-12T12:00:00Z"); // 15:00 MSK
    expect(quietSendAfter(now, s(0, 540))).toEqual(now);
  });
  it("inside: the next quiet end in the user's zone", () => {
    const now = at("2026-12-12T22:17:42Z"); // 01:17 MSK on the 13th
    expect(quietSendAfter(now, s(0, 540))).toEqual(at("2026-12-13T06:00:00Z")); // 09:00 MSK
  });
  it("wrap past midnight: before midnight → tomorrow's end", () => {
    const now = at("2026-12-12T20:00:00Z"); // 23:00 MSK
    expect(quietSendAfter(now, s(22 * 60, 8 * 60))).toEqual(at("2026-12-13T05:00:00Z")); // 08:00 MSK
  });
  it("no quiet hours (from == to): now", () => {
    const now = at("2026-12-12T22:00:00Z");
    expect(quietSendAfter(now, s(0, 0))).toEqual(now);
  });
  it("DST: the end lands on the local wall time after the clock change", () => {
    // Europe/Berlin goes CET→CEST on 2026-03-29 at 02:00 local (01:00Z)
    const now = at("2026-03-28T23:30:00Z"); // 00:30 CET
    expect(quietSendAfter(now, s(0, 540, "Europe/Berlin"))).toEqual(at("2026-03-29T07:00:00Z")); // 09:00 CEST
    // CEST→CET on 2026-10-25 at 03:00 local (01:00Z)
    const autumn = at("2026-10-24T22:30:00Z"); // 00:30 CEST
    expect(quietSendAfter(autumn, s(0, 540, "Europe/Berlin"))).toEqual(at("2026-10-25T08:00:00Z")); // 09:00 CET
  });
  it("an unknown zone falls back to Europe/Moscow", () => {
    const now = at("2026-12-12T22:00:00Z"); // 01:00 MSK
    expect(quietSendAfter(now, s(0, 540, "Mars/Base"))).toEqual(at("2026-12-13T06:00:00Z"));
  });
});

describe("validTimezone", () => {
  it("IANA names pass, junk fails", () => {
    expect(validTimezone("Europe/Moscow")).toBe(true);
    expect(validTimezone("America/New_York")).toBe(true);
    expect(validTimezone("Mars/Base")).toBe(false);
    expect(validTimezone("")).toBe(false);
  });
});
