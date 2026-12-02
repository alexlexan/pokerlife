import { describe, it, expect } from "vitest";
import { Prisma } from "../generated/prisma/client";
import { DEFAULT_TZ, dayOf, phase, phaseSql, seriesDays } from "./phase";

const d = (s: string) => new Date(s);
// festival dates are wall-clock days stored as UTC midnight
const fest = { startDate: d("2026-12-03T00:00:00Z"), endDate: d("2026-12-14T00:00:00Z"), status: "UPCOMING" as const };

describe("dayOf", () => {
  it("UTC midnight is a date-only value: its UTC calendar day in any zone", () => {
    expect(dayOf(d("2026-12-03T00:00:00Z"), "America/Los_Angeles")).toBe("2026-12-03");
    expect(dayOf(d("2026-12-03T00:00:00Z"), "Asia/Tokyo")).toBe("2026-12-03");
  });
  it("an instant is read in the venue zone", () => {
    expect(dayOf(d("2026-12-03T03:00:00Z"), "America/Los_Angeles")).toBe("2026-12-02");
    expect(dayOf(d("2026-12-03T22:00:00Z"), "Europe/Moscow")).toBe("2026-12-04");
  });
  it("falls back to the default zone for a missing or unknown one", () => {
    expect(DEFAULT_TZ).toBe("Europe/Moscow");
    expect(dayOf(d("2026-12-03T22:00:00Z"), null)).toBe("2026-12-04");
    expect(dayOf(d("2026-12-03T22:00:00Z"), "Not/AZone")).toBe("2026-12-04");
  });
});

describe("phase", () => {
  it("is UPCOMING before the start day, ONGOING from the start through the end day, FINISHED after", () => {
    expect(phase(fest, "Europe/Minsk", d("2026-12-02T20:59:00Z"))).toBe("UPCOMING");
    // the start day has begun in Minsk (UTC+3) though not yet in UTC
    expect(phase(fest, "Europe/Minsk", d("2026-12-02T21:00:00Z"))).toBe("ONGOING");
    expect(phase(fest, "Europe/Minsk", d("2026-12-14T20:59:00Z"))).toBe("ONGOING");
    expect(phase(fest, "Europe/Minsk", d("2026-12-14T21:00:00Z"))).toBe("FINISHED");
  });

  it("uses the venue's 'today': late evening in Las Vegas is still the previous day", () => {
    expect(phase(fest, "America/Los_Angeles", d("2026-12-03T05:00:00Z"))).toBe("UPCOMING");
    expect(phase(fest, "America/Los_Angeles", d("2026-12-03T08:00:00Z"))).toBe("ONGOING");
  });

  it("ignores a stale stored status when there are dates", () => {
    expect(phase({ ...fest, status: "FINISHED" }, null, d("2026-12-01T12:00:00Z"))).toBe("UPCOMING");
    expect(phase({ ...fest, status: "UPCOMING" }, null, d("2026-12-20T12:00:00Z"))).toBe("FINISHED");
  });

  it("without an end date lasts its start day only", () => {
    const ev = { startDate: d("2026-12-03T09:00:00Z"), endDate: null, status: "UPCOMING" as const };
    expect(phase(ev, "Europe/Minsk", d("2026-12-03T20:00:00Z"))).toBe("ONGOING");
    expect(phase(ev, "Europe/Minsk", d("2026-12-03T21:00:00Z"))).toBe("FINISHED");
  });

  it("without a start date keeps the stored status", () => {
    expect(phase({ startDate: null, endDate: null, status: "ONGOING" }, null, d("2026-12-03T00:00:00Z"))).toBe("ONGOING");
  });
});

describe("seriesDays", () => {
  it("counts the series' days and today's number while it runs", () => {
    expect(seriesDays(fest, "Europe/Minsk", d("2026-12-01T12:00:00Z"))).toEqual({ dayNumber: null, totalDays: 12 });
    expect(seriesDays(fest, "Europe/Minsk", d("2026-12-02T21:30:00Z"))).toEqual({ dayNumber: 1, totalDays: 12 });
    expect(seriesDays(fest, "Europe/Minsk", d("2026-12-05T12:00:00Z"))).toEqual({ dayNumber: 3, totalDays: 12 });
    expect(seriesDays(fest, "Europe/Minsk", d("2026-12-20T12:00:00Z"))).toEqual({ dayNumber: null, totalDays: 12 });
  });
  it("a single day without an end; nothing without a start", () => {
    expect(seriesDays({ ...fest, endDate: null }, null, d("2026-12-03T12:00:00Z"))).toEqual({ dayNumber: 1, totalDays: 1 });
    expect(seriesDays({ startDate: null, endDate: null, status: "UPCOMING" }, null, d("2026-12-03T12:00:00Z"))).toEqual({
      dayNumber: null,
      totalDays: null,
    });
  });
});

describe("phaseSql", () => {
  it("builds the same rule as SQL over a table alias with a zone expression and a bound now", () => {
    const now = d("2026-12-03T00:00:00Z");
    const sql = phaseSql("f", Prisma.sql`f."timezone"`, now);
    expect(sql.sql).toContain(`f."startDate"`);
    expect(sql.sql).toContain(`COALESCE(f."endDate", f."startDate")`);
    expect(sql.sql).toContain(`f."status"::text`);
    expect(sql.values).toContain(now);
    expect(sql.values).toContain(DEFAULT_TZ);
  });
});
