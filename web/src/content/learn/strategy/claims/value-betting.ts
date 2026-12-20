// Claims of the «value-betting» article, shared by ru/ and en/value-betting.ts. Preflop facts: our 40bb charts (BTN
// open, BB defence vs BTN, default opponent). Equities: our calculator, exact enumeration (postflop, fast). Combo
// counts and the river EV are arithmetic in the text; postflop sizings and slowplay advice are sourced guidelines.
import type { Claim } from "../types";

const btnOpen = (hand: string): Claim => ({ kind: "chart", spot: { stack: 40, situation: "open", hero: "BTN" }, hand, action: "raise" });
const bbVsBtn = (hand: string, action: "allin" | "raise" | "call"): Claim => ({
  kind: "chart",
  spot: { stack: 40, situation: "vsOpen", hero: "BB", villain: "BTN" },
  hand,
  action,
});
const eq = (hero: string, villain: string, board: string, pct: [number, number]): Claim => ({ kind: "equity", hands: [hero, villain], board, pct });

const FLOP = "Kh 8d 4c";
const RIVER = "Kh 8d 4c 2s 9s";

export const CLAIMS: Claim[] = [
  // Example hand: BTN opens KQo, 88 and A8o at 40bb.
  btnOpen("KQo"),
  btnOpen("88"),
  btnOpen("A8o"),
  // BB's calling range at 40bb holds every king from KJ down (K2o is mixed, so not claimed)…
  bbVsBtn("KJo", "call"),
  bbVsBtn("KTo", "call"),
  bbVsBtn("K9o", "call"),
  bbVsBtn("K8o", "call"),
  bbVsBtn("K4s", "call"),
  bbVsBtn("K3o", "call"),
  bbVsBtn("JTs", "call"),
  bbVsBtn("A8o", "call"),
  bbVsBtn("87s", "call"),
  bbVsBtn("A4s", "call"),
  // …but not AK, the big pairs or the small pairs: those 3-bet or go all-in, so no sets on K-8-4.
  bbVsBtn("AKo", "raise"),
  bbVsBtn("KK", "raise"),
  bbVsBtn("QQ", "raise"),
  bbVsBtn("99", "raise"),
  bbVsBtn("88", "allin"),
  bbVsBtn("44", "allin"),
  bbVsBtn("22", "allin"),
  // Flop K-8-4: KQ vs a worse king, a king that will improve, and two pair.
  eq("Ks Qd", "Kc Jc", FLOP, [81.6, 18.4]),
  eq("Ks Qd", "Kd 9h", FLOP, [86.1, 13.9]),
  eq("Ks Qd", "Kd 8c", FLOP, [15.1, 84.9]),
  // River: the board is complete, so each hand simply wins or loses.
  eq("Ks Qd", "Kc Jc", RIVER, [100, 0]),
  eq("Ks Qd", "Kd 9h", RIVER, [0, 100]),
  // Slowplay: a set on a dry board loses little by giving a free card; on a wet board it is barely ahead.
  eq("8s 8c", "Kc Jc", FLOP, [94.7, 5.3]),
  eq("8s 8c", "Kc Jc", "Kh 8d 4c 2s", [100, 0]),
  eq("8s 8c", "Jh Th", "9h 8h 4c", [57.9, 42.1]),
];
