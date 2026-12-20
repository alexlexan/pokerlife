// Claims of the «odds-and-outs» article, shared by ru/ and en/odds-and-outs.ts. Every percentage in the text is one
// of these: outs (combinatorics from 47 / 46 unknown cards) or equity (our calculator, exact enumeration).
import type { Claim } from "../types";

const outs = (n: number, from: "flop" | "turn", to: "next" | "river", pct: number): Claim => ({ kind: "outs", outs: n, from, to, pct });
const eq = (hero: string, villain: string, board: string, pct: [number, number]): Claim => ({ kind: "equity", hands: [hero, villain], board, pct });

/** The outs chart as printed (one decimal): [outs, flop → turn, turn → river, flop → river]. */
const OUTS_CHART: [number, number, number, number][] = [
  [2, 4.3, 4.3, 8.4],
  [4, 8.5, 8.7, 16.5],
  [6, 12.8, 13.0, 24.1],
  [8, 17.0, 17.4, 31.5],
  [9, 19.1, 19.6, 35.0],
  [12, 25.5, 26.1, 45.0],
  [15, 31.9, 32.6, 54.1],
];

export const CLAIMS: Claim[] = [
  // The chart (its numbers are reused in the rule of 2 and 4, the pot-odds example, FAQ and takeaways).
  ...OUTS_CHART.flatMap(([n, turn, river, both]) => [outs(n, "flop", "next", turn), outs(n, "turn", "next", river), outs(n, "flop", "river", both)]),
  // Flush draw {Jh}{Th} vs top pair {As}{Kd}: flop (with backdoors) and turn (9 of 44 cards when the hands are known).
  eq("Jh Th", "As Kd", "Kh 7h 2c", [39.5, 60.5]),
  eq("Jh Th", "As Kd", "Kh 7h 2c 4s", [20.5, 79.5]),
  // Dirty outs: two overcards vs top pair and vs two pair.
  eq("Ac Qd", "Js Tc", "Jh 8s 3c", [23.3, 76.7]),
  eq("Ac Qd", "Jd 8d", "Jh 8s 3c", [6.6, 93.4]),
  // Dirty outs: an open-ender vs top pair, without and with the opponent's flush draw.
  eq("9c 8c", "Ks Qd", "7h 6s Kd", [34.2, 65.8]),
  eq("9c 8c", "Kh Qh", "7h 6h Kd", [20.3, 79.7]),
  // Combo draw (15 outs) vs an overpair.
  eq("8h 7h", "Ks Kd", "9h 6c 2h", [56.3, 43.7]),
];
