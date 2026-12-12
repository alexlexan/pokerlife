import { describe, it, expect } from "vitest";
import { hmFestivalPart, seriesMatches, seriesWindow } from "./festivalSeries";

const f = (nameEn: string, series: string | null, location: string | null) => ({ nameEn, series, location });

describe("seriesMatches (prod series names, 2026-12-12)", () => {
  it("takes the festival part of a Hendon Mob series name", () => {
    expect(hmFestivalPart("World Series of Poker - WSOP Paradise 2026, Nassau")).toBe("WSOP Paradise 2026");
    expect(hmFestivalPart("Triton Poker Super High Roller Series Northern Cyprus")).toBe("Triton Poker Super High Roller Series Northern Cyprus");
  });

  it("matches the same festival", () => {
    expect(seriesMatches("World Series of Poker - WSOP Paradise 2026, Nassau", f("WSOP Paradise", "WSOP", "Nassau"))).toBe(true);
    expect(seriesMatches("World Series of Poker - WSOP Paradise 2026", f("WSOP Paradise", "WSOP", "Nassau"))).toBe(true);
    expect(seriesMatches("European Poker Tour - EPT Prague, Prague", f("EPT Prague", "EPT", "Prague"))).toBe(true);
    expect(seriesMatches("World Poker Tour - WPT World Championship, Las Vegas", f("WPT World Championship", "WPT", "Las Vegas"))).toBe(true);
    expect(seriesMatches("Triton Poker Super High Roller Series Northern Cyprus, Kyrenia", f("Triton Super High Roller Series North Cyprus 2026", "Triton", "Kyrenia"))).toBe(true);
    expect(seriesMatches("Russian Poker Tour - RPT Grand Final Minsk, Minsk", f("Russian Poker Tour Grand Final Minsk", "RPT", "Minsk"))).toBe(true);
  });

  it("does not match another festival of the same tour or city", () => {
    expect(seriesMatches("World Poker Tour - WPT Venetian Las Vegas Fall Championship, Las Vegas", f("WPT World Championship", "WPT", "Las Vegas"))).toBe(false);
    expect(seriesMatches("Triton One Northern Cyprus, Kyrenia", f("Triton Super High Roller Series North Cyprus 2026", "Triton", "Kyrenia"))).toBe(false);
    expect(seriesMatches("Poker After Dark - The Big Sweat, Nassau", f("WSOP Paradise", "WSOP", "Nassau"))).toBe(false);
    expect(seriesMatches("2026 ARIA Poker Open, Las Vegas", f("WPT World Championship", "WPT", "Las Vegas"))).toBe(false);
    expect(seriesMatches(null, f("EPT Prague", "EPT", "Prague"))).toBe(false);
  });
});

describe("seriesWindow", () => {
  it("a day before the start to two days after the end; no end — the last event or 3 weeks", () => {
    const s = new Date("2026-12-02T00:00:00Z");
    expect(seriesWindow({ startDate: s, endDate: new Date("2026-12-13T00:00:00Z") }, null)).toEqual({
      from: new Date("2026-12-01T00:00:00Z"), to: new Date("2026-12-15T00:00:00Z"),
    });
    expect(seriesWindow({ startDate: s, endDate: null }, null)!.to).toEqual(new Date("2026-12-25T00:00:00Z"));
    expect(seriesWindow({ startDate: null, endDate: null }, null)).toBeNull();
  });
});
