// api/src/lib/points/market.test.ts
import { describe, it, expect } from "vitest";
import { effectiveStatus, statusWhere, marketDto } from "./market";
import { marketRow, MARKET_CLOSES_AT as future } from "../../../test/contractFixtures";

const now = new Date("2026-12-10T12:00:00Z");
const past = new Date("2026-12-10T11:00:00Z");

describe("effectiveStatus", () => {
  it("OPEN past closesAt reads as CLOSED", () => {
    expect(effectiveStatus({ status: "OPEN", closesAt: past }, now)).toBe("CLOSED");
    expect(effectiveStatus({ status: "OPEN", closesAt: future }, now)).toBe("OPEN");
    expect(effectiveStatus({ status: "VOID", closesAt: future }, now)).toBe("VOID");
  });
});

describe("statusWhere", () => {
  it("maps the public tabs; unknown → null", () => {
    expect(statusWhere("open", now)).toEqual({ status: "OPEN", closesAt: { gt: now } });
    expect(statusWhere("closed", now)).toEqual({ OR: [{ status: "CLOSED" }, { status: "OPEN", closesAt: { lte: now } }] });
    expect(statusWhere("resolved", now)).toEqual({ status: { in: ["RESOLVED", "VOID"] } });
    expect(statusWhere("all", now)).toEqual({ status: { not: "DRAFT" } });
    expect(statusWhere("drafts", now)).toBeNull();
  });
});

describe("marketDto", () => {
  it("adds pool, percentages and the prediction count", () => {
    const d = marketDto(marketRow, now);
    expect(d.pool).toBe(40);
    expect(d.predictions).toBe(4);
    expect(d.outcomes.map((o) => o.pct)).toEqual([75, 25]);
    expect(d.status).toBe("OPEN");
    expect(d.closesAt).toBe(future.toISOString());
  });
  it("empty pool → 0 %", () => {
    const d = marketDto({ ...marketRow, outcomes: marketRow.outcomes.map((o) => ({ ...o, pool: 0 })) }, now);
    expect(d.outcomes.map((o) => o.pct)).toEqual([0, 0]);
  });
});
