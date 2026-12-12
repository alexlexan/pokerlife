import { describe, it, expect } from "vitest";
import type { Market, MyStake } from "@/types/api";
import { predictionStats, splitMarkets } from "./stats";

const m = (slug: string, status: Market["status"], winnerId: string | null = null) => ({ slug, status, winnerId }) as Market;
const s = (slug: string, outcomeId: string, amount: number, payout: number | null) =>
  ({ id: `${slug}-${outcomeId}`, amount, payout, outcome: { id: outcomeId }, market: { slug } }) as unknown as MyStake;

describe("splitMarkets", () => {
  it("open + waiting first, settled (resolved or void) second", () => {
    const r = splitMarkets([m("a", "OPEN"), m("b", "RESOLVED", "x"), m("c", "CLOSED"), m("d", "VOID")]);
    expect(r.active.map((x) => x.slug)).toEqual(["a", "c"]);
    expect(r.settled.map((x) => x.slug)).toEqual(["b", "d"]);
  });
});

describe("predictionStats", () => {
  it("counts guessed markets among resolved, waiting, open stakes and the profit", () => {
    const markets = [m("a", "OPEN"), m("b", "RESOLVED", "x"), m("c", "CLOSED"), m("d", "RESOLVED", "y"), m("e", "VOID")];
    const stakes = [s("a", "x", 100, null), s("a", "z", 200, null), s("b", "x", 150, 490), s("c", "x", 50, null), s("d", "x", 50, 0), s("e", "x", 30, 30)];
    expect(predictionStats(markets, stakes)).toEqual({ guessed: 1, resolved: 2, waiting: 1, openMarkets: 2, profit: 290 });
  });
});
