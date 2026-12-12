import { describe, it, expect } from "vitest";
import { playerTotals } from "./playerTotals";

describe("playerTotals", () => {
  it("derives online total and best cash from results when nothing is stored (Kravchenko: online wins, live best $168K)", () => {
    expect(playerTotals({ totalOnline: null, bestCash: 168000 }, 3942051, 1751384)).toEqual({ totalOnline: 3942051, bestCash: 1751384 });
  });

  it("keeps larger stored values (Hendon Mob may count results we do not hold)", () => {
    expect(playerTotals({ totalOnline: 5000000, bestCash: 2000000 }, 3942051, 1751384)).toEqual({ totalOnline: 5000000, bestCash: 2000000 });
  });

  it("null when there is nothing positive", () => {
    expect(playerTotals({ totalOnline: null, bestCash: null }, null, null)).toEqual({ totalOnline: null, bestCash: null });
    expect(playerTotals({ totalOnline: 0, bestCash: 0 }, 0, 0)).toEqual({ totalOnline: null, bestCash: null });
  });
});
