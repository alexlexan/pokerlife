// Claims of the «3-bet» article, shared by ru/ and en/3-bet.ts: answers to an open from our 40bb and 25bb vsOpen
// charts (SPR; there are no 100bb vsOpen and no vs3bet charts). Pure actions only; mixed hands are named in the text
// as «sometimes / mostly» without a claim.
import type { Claim } from "../types";

type Act = "raise" | "allin" | "call" | "fold";
type Seat = "UTG" | "UTG1" | "LJ" | "HJ" | "CO" | "BTN" | "SB" | "BB";
const vs = (stack: 40 | 25, hero: Seat, villain: Seat, action: Act, hands: string[]): Claim[] =>
  hands.map((hand) => ({ kind: "chart", spot: { stack, situation: "vsOpen", hero, villain }, hand, action }));

export const CLAIMS: Claim[] = [
  // Table «3-bet, call or fold», 40bb. CO against UTG.
  ...vs(40, "CO", "UTG", "raise", ["AA", "KK", "QQ", "JJ", "AKs", "AKo", "A4s"]),
  ...vs(40, "CO", "UTG", "call", ["AQs", "KQs", "99", "88", "77", "66", "AQo"]),
  ...vs(40, "CO", "UTG", "fold", ["KJo", "A9o", "44"]),
  // BTN against CO.
  ...vs(40, "BTN", "CO", "raise", ["AA", "KK", "QQ", "JJ", "TT", "AKs", "AQs", "AKo", "K7s", "K6s"]),
  ...vs(40, "BTN", "CO", "allin", ["KTs", "JTs", "88"]),
  ...vs(40, "BTN", "CO", "call", ["KQs", "ATs", "K9s", "66", "55", "44", "33", "22", "T9s"]),
  ...vs(40, "BTN", "CO", "fold", ["K9o", "Q9o", "A8o", "Q4o"]),
  // SB against BTN.
  ...vs(40, "SB", "BTN", "raise", ["AA", "KK", "QQ", "JJ", "TT", "99", "88", "AKs", "AJs", "AKo", "AJo", "A9o", "A2s", "K7s", "65s"]),
  ...vs(40, "SB", "BTN", "call", ["KQs", "A5s", "77", "66", "55", "44", "33", "22", "ATo", "T9s"]),
  ...vs(40, "SB", "BTN", "fold", ["Q7o", "K9o"]),
  // BB against BTN.
  ...vs(40, "BB", "BTN", "raise", ["AA", "KK", "QQ", "JJ", "TT", "99", "AKs", "AQs", "AJs", "KQs", "AKo"]),
  ...vs(40, "BB", "BTN", "allin", ["AQo", "AJo", "88", "77", "66", "55", "44", "33", "22", "A5o"]),
  ...vs(40, "BB", "BTN", "call", ["KJs", "ATo", "K9o", "76s", "72s", "KQo"]),
  ...vs(40, "BB", "BTN", "fold", ["72o", "83o"]),
  // 25bb: the same hands move to all-in.
  ...vs(25, "BB", "BTN", "allin", ["99", "KQo"]),
  ...vs(25, "SB", "BTN", "allin", ["88"]),
];
