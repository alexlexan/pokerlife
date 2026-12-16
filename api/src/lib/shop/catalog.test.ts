import { describe, it, expect } from "vitest";
import { CATALOG, itemById, isPrize, OCEAN } from "./catalog";

describe("catalog", () => {
  it("has unique ids", () => {
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
  });
  it("prices tickets at the approved rate and the whole $500 as monthly stock", () => {
    const t = CATALOG.filter((i) => i.category === "TOURNEY");
    expect(t.map((i) => [i.usd, i.price, i.monthlyStock])).toEqual([[5, 1000, 40], [10, 2000, 15], [25, 5000, 4], [50, 10000, 1]]);
    expect(t.reduce((s, i) => s + i.usd! * i.monthlyStock!, 0)).toBe(500);
  });
  it("lists merch as soon", () => {
    expect(CATALOG.filter((i) => i.category === "MERCH").map((i) => [i.id, i.price, i.soon])).toEqual([
      ["merch-tshirt", 18000, true], ["merch-cap", 18000, true], ["merch-hoodie", 60000, true],
    ]);
  });
  it("has 34 profile items: 16 frames, 8 nick styles, 10 ocean badges", () => {
    const p = CATALOG.filter((i) => i.category === "PROFILE");
    expect(p).toHaveLength(34);
    expect(p.filter((i) => i.slot === "FRAME")).toHaveLength(16);
    expect(p.filter((i) => i.slot === "NICK")).toHaveLength(8);
    expect(p.filter((i) => i.slot === "BADGE")).toHaveLength(10);
  });
  it("orders the ocean ladder by rank with rising prices", () => {
    expect(OCEAN.map((i) => i.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(OCEAN.map((i) => i.price)).toEqual([300, 600, 1000, 1500, 2500, 4000, 6000, 10000, 15000, 25000]);
  });
  it("finds items and tells prizes from cosmetics", () => {
    expect(itemById("ticket-5")?.price).toBe(1000);
    expect(itemById("nope")).toBeUndefined();
    expect(isPrize(itemById("ticket-5")!)).toBe(true);
    expect(isPrize(itemById("merch-cap")!)).toBe(true);
    expect(isPrize(itemById("frame-neon")!)).toBe(false);
  });
});
