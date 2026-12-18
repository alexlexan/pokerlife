// Claims of the «check-raise» article, shared by ru/ and en/check-raise.ts. Preflop facts: our 40bb charts (BTN open,
// BB defence vs BTN): who has which two pairs, straights and sets on 9-8-6. Equities: our calculator, exact
// enumeration. Check-raise sizes and frequencies are NOT in our data: the text gives them as guidelines from Upswing
// Poker / PokerNews and the GTO Wizard blog (see `sources`).
import type { Claim } from "../types";

type Act = "raise" | "allin" | "call" | "fold";
const btnOpen = (action: Act, hands: string[]): Claim[] =>
  hands.map((hand) => ({ kind: "chart", spot: { stack: 40, situation: "open", hero: "BTN" }, hand, action }));
const bbVsBtn = (action: Act, hands: string[]): Claim[] =>
  hands.map((hand) => ({ kind: "chart", spot: { stack: 40, situation: "vsOpen", hero: "BB", villain: "BTN" }, hand, action }));
const eq = (hero: string, villain: string, board: string, pct: [number, number]): Claim => ({ kind: "equity", hands: [hero, villain], board, pct });
const outs = (n: number, from: "flop" | "turn", to: "next" | "river", pct: number): Claim => ({ kind: "outs", outs: n, from, to, pct });

export const CLAIMS: Claim[] = [
  // 9-8-6 at 40bb: suited two pairs/straights in both ranges (BB 96s is mixed, not claimed); offsuit ones only BB calls;
  // sets only BTN opens (BB 3-bets 99, shoves 88/66). AKo: the BTN hand that folds to a check-raise.
  ...bbVsBtn("call", ["98s", "98o", "96o", "86o", "T7o", "75o", "86s", "T7s", "75s", "JTs", "76s"]),
  ...btnOpen("fold", ["98o", "96o", "86o", "T7o", "75o"]),
  ...btnOpen("raise", ["99", "88", "66", "JJ", "AKo", "98s", "96s", "86s", "T7s", "75s"]),
  ...bbVsBtn("raise", ["99"]),
  ...bbVsBtn("allin", ["88", "66"]),
  // Value: two pair vs an overpair and vs an open-ended draw; two pair vs a set.
  eq("9h 8h", "Jc Js", "9c 8d 6h", [71.7, 28.3]),
  eq("9h 8h", "Jd Td", "9c 8d 6h", [66.7, 33.3]),
  eq("9h 8h", "6s 6d", "9c 8d 6h", [22.8, 77.2]),
  // Semi-bluffs: an open-ended draw vs an overpair, a pair + open-ended draw vs an overpair.
  eq("Jd Td", "Ac As", "9c 8d 6h", [36.9, 63.1]),
  eq("7c 6c", "Jh Js", "9c 8d 6h", [46.5, 53.5]),
  outs(8, "flop", "next", 17.0),
  outs(8, "flop", "river", 31.5),
  // Facing a check-raise: overcards and an overpair against two pair, an overpair against a straight.
  eq("Ac Kd", "9h 8h", "9c 8d 6h", [4.7, 95.3]),
  eq("Jc Js", "Td 7d", "9c 8d 6h", [4.8, 95.2]),
];
