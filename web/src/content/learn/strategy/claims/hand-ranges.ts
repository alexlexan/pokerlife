// Claims of the «hand-ranges» article, shared by ru/ and en/hand-ranges.ts: the 100bb UTG open range written in
// notation (every hand in it raises, the hands just outside fold), combo counts, the flop equities of the worked
// example (KhQh on Ks 7d 2c) and the 40bb big-blind answer to a UTG open (range shapes).
import type { Claim } from "../types";

const utg = (hand: string, action: "raise" | "fold"): Claim => ({ kind: "chart", spot: { stack: 100, situation: "open", hero: "UTG" }, hand, action });
const bbVsUtg = (hand: string, action: "raise" | "call"): Claim => ({
  kind: "chart",
  spot: { stack: 40, situation: "vsOpen", hero: "BB", villain: "UTG" },
  hand,
  action,
});

/** 44+, A3s+, KTs+, QTs+, JTs, T9s, AJo+, KQo — 186 combos, the whole 100bb UTG open. */
export const UTG_100 = [
  ...["AA", "KK", "QQ", "JJ", "TT", "99", "88", "77", "66", "55", "44"],
  ...["AKs", "AQs", "AJs", "ATs", "A9s", "A8s", "A7s", "A6s", "A5s", "A4s", "A3s"],
  ...["KQs", "KJs", "KTs", "QJs", "QTs", "JTs", "T9s"],
  ...["AKo", "AQo", "AJo", "KQo"],
];

export const CLAIMS: Claim[] = [
  // Notation: every hand of the written range is a pure raise; the next hand down each line is a fold.
  ...UTG_100.map((h) => utg(h, "raise")),
  ...["33", "A2s", "K9s", "Q9s", "J9s", "98s", "ATo", "KJo", "QJo"].map((h) => utg(h, "fold")),
  // Combos: a pair 6, a suited hand 4, an offsuit hand 12 (1326 / n).
  { kind: "combos", hand: "AA", oneIn: 221 },
  { kind: "combos", hand: "AKs", oneIn: 332 },
  { kind: "combos", hand: "AKo", oneIn: 111 },
  // Worked example: KhQh on Ks 7d 2c against single hands of the UTG range.
  { kind: "equity", hands: ["Kh Qh", "Ad Kd"], board: "Ks 7d 2c", pct: [12, 88] },
  { kind: "equity", hands: ["Kh Qh", "7s 7h"], board: "Ks 7d 2c", pct: [2, 98] },
  { kind: "equity", hands: ["Kh Qh", "Jc Jd"], board: "Ks 7d 2c", pct: [91, 9] },
  { kind: "equity", hands: ["Kh Qh", "Ac Qc"], board: "Ks 7d 2c", pct: [82, 18] },
  // The hero's preflop call (40bb: there are no 100bb defence charts) and the range shapes section.
  bbVsUtg("KQs", "call"),
  ...["AA", "KK", "QQ", "JJ", "AKs", "AKo"].map((h) => bbVsUtg(h, "raise")),
  ...["TT", "AQs", "AQo", "AJs"].map((h) => bbVsUtg(h, "call")),
];
