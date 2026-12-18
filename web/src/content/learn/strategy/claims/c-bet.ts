// Claims of the «c-bet» article, shared by ru/ and en/c-bet.ts. Preflop facts: our 40bb charts (BTN open, BB defence
// vs BTN). Equities: our calculator, exact enumeration. Postflop sizings and frequencies are NOT in our data: the text
// gives them as guidelines from the GTO Wizard blog and PokerNews (see `sources`), qualitatively.
import type { Claim } from "../types";

const btnOpen = (hand: string): Claim => ({ kind: "chart", spot: { stack: 40, situation: "open", hero: "BTN" }, hand, action: "raise" });
const bbVsBtn = (hand: string, action: "raise" | "call"): Claim => ({
  kind: "chart",
  spot: { stack: 40, situation: "vsOpen", hero: "BB", villain: "BTN" },
  hand,
  action,
});
const eq = (hero: string, villain: string, board: string, pct: [number, number]): Claim => ({ kind: "equity", hands: [hero, villain], board, pct });
const outs = (n: number, from: "flop" | "turn", to: "next" | "river", pct: number): Claim => ({ kind: "outs", outs: n, from, to, pct });

export const CLAIMS: Claim[] = [
  // Range advantage: BTN opens AQo and AKs at 40bb; BB 3-bets the premiums and calls with low connected hands.
  btnOpen("AA"),
  btnOpen("KK"),
  btnOpen("AQo"),
  btnOpen("AKs"),
  bbVsBtn("AA", "raise"),
  bbVsBtn("KK", "raise"),
  bbVsBtn("QQ", "raise"),
  bbVsBtn("AKo", "raise"),
  bbVsBtn("AKs", "raise"),
  bbVsBtn("98s", "call"),
  bbVsBtn("86s", "call"),
  bbVsBtn("76o", "call"),
  bbVsBtn("65s", "call"),
  bbVsBtn("T8o", "call"),
  // The example hand: BB's calls that meet K-7-2.
  bbVsBtn("K9o", "call"),
  bbVsBtn("K7o", "call"),
  bbVsBtn("87s", "call"),
  bbVsBtn("JTo", "call"),
  bbVsBtn("JTs", "call"),
  // AQ on a dry K-7-2: behind the hands that call, ahead of the hands that fold.
  eq("As Qd", "8c 7c", "Kc 7h 2s", [21.9, 78.1]),
  eq("As Qd", "Kd 9c", "Kc 7h 2s", [13.4, 86.6]),
  eq("As Qd", "Jh Td", "Kc 7h 2s", [75.7, 24.3]),
  // Turns: a jack (10 outs vs a pair of sevens) and an ace (top pair).
  eq("As Qd", "8c 7c", "Kc 7h 2s Jd", [22.7, 77.3]),
  eq("As Qd", "8c 7c", "Kc 7h 2s Ad", [88.6, 11.4]),
  // Wet boards: a nut flush draw + overcards vs top pair, the same AK without the draw; AK on a low connected flop.
  eq("Ah Kh", "Jc Tc", "Jh 8h 3c", [51.7, 48.3]),
  eq("Ah Kd", "Jc Tc", "Jh 8h 3c", [25.3, 74.7]),
  eq("Ac Kd", "9h 8h", "9c 8d 6h", [4.7, 95.3]),
  // Draws: one card (flop → turn, turn → river) and both cards.
  outs(9, "flop", "next", 19.1),
  outs(9, "flop", "river", 35.0),
  outs(9, "turn", "next", 19.6),
  outs(8, "turn", "next", 17.4),
];
