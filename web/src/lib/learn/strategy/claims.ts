// web/src/lib/learn/strategy/claims.ts — checks a strategy article's facts against the charts, combinatorics and our
// own calculators, so the text can't drift from what the rest of /learn shows. Used by strategy.test.ts.
import type { Claim } from "@/content/learn/strategy/types";
import { findChart } from "@/lib/learn/ranges/charts";
import { combos, isHand } from "@/lib/learn/ranges/hands";
import { mainAction, mixOf } from "@/lib/learn/ranges/model";
import { indexOf } from "@/lib/learn/tools/deck";
import { equityExact } from "@/lib/learn/tools/equity";
import { icm } from "@/lib/learn/tools/icm";

export type ClaimResult = { ok: boolean; actual: string };
const cards = (s: string) => (s ? s.split(" ").map(indexOf) : []);
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
const round1 = (x: number) => Math.round(x * 10) / 10;

export function checkClaim(c: Claim): ClaimResult {
  switch (c.kind) {
    case "chart": {
      const chart = findChart(c.spot);
      if (!chart || !isHand(c.hand)) return { ok: false, actual: chart ? `bad hand ${c.hand}` : "no chart" };
      const mix = mixOf(chart, c.hand);
      const a = mainAction(mix);
      // Mix values are percents summing to 100. Articles may only claim pure actions.
      if ((mix[a] ?? 0) < 100) return { ok: false, actual: `mix ${JSON.stringify(mix)}` };
      return { ok: a === c.action, actual: a };
    }
    case "outs": {
      const unseen = c.from === "flop" ? 47 : 46;
      const miss = (unseen - c.outs) / unseen;
      const p = c.from === "flop" && c.to === "river" ? 1 - miss * ((unseen - 1 - c.outs) / (unseen - 1)) : 1 - miss;
      return { ok: near(p * 100, c.pct, 0.5), actual: `${round1(p * 100)}%` };
    }
    case "combos": {
      const n = c.hand === "pair" ? 78 : isHand(c.hand) ? combos(c.hand) : 0;
      if (!n) return { ok: false, actual: `bad hand ${c.hand}` };
      const oneIn = Math.round(1326 / n);
      return { ok: oneIn === c.oneIn, actual: `1 in ${oneIn}` };
    }
    case "equity": {
      const all = [...c.hands.flatMap((h) => cards(h)), ...cards(c.board ?? "")];
      if (new Set(all).size !== all.length) return { ok: false, actual: "duplicate card" };
      const rows = equityExact("nlh", c.hands.map(cards), cards(c.board ?? "")).rows;
      const pct = rows.map((r) => r.equity * 100);
      return { ok: pct.length === c.pct.length && pct.every((p, i) => near(p, c.pct[i], 1)), actual: pct.map(round1).join(" / ") };
    }
    case "icm": {
      const eq = icm(c.stacks, c.payouts);
      return { ok: eq.length === c.equity.length && eq.every((v, i) => near(v, c.equity[i], Math.max(0.005 * c.equity[i], 0.01))), actual: eq.map(round1).join(" / ") };
    }
  }
  const never: never = c;
  throw new Error(`unknown claim ${JSON.stringify(never)}`);
}
