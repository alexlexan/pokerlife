// Claims of the «mtt-stages» article, shared by ru/ and en/mtt-stages.ts: open charts at 100/40/25/15bb (one seat
// across stacks, the steal example, short stack) and blind defence against a button open at 40 and 25bb (vsOpen).
// Pure actions only; mixed hands are not claimed.
import type { Claim } from "../types";

type Seat = "UTG" | "UTG1" | "LJ" | "HJ" | "CO" | "BTN" | "SB" | "BB";
type Act = "raise" | "allin" | "call" | "fold";
const open = (stack: 100 | 40 | 25 | 15, hero: Seat, action: Act, hands: string[]): Claim[] =>
  hands.map((hand) => ({ kind: "chart", spot: { stack, situation: "open", hero }, hand, action }));
const vsBtn = (stack: 40 | 25, hero: "SB" | "BB", action: Act, hands: string[]): Claim[] =>
  hands.map((hand) => ({ kind: "chart", spot: { stack, situation: "vsOpen", hero, villain: "BTN" }, hand, action }));

export const CLAIMS: Claim[] = [
  // Table «one seat (UTG+1), four stacks».
  ...open(100, "UTG1", "raise", ["65s", "33", "ATo", "AJo"]),
  ...open(100, "UTG1", "fold", ["QJo"]),
  ...open(40, "UTG1", "raise", ["QJo", "ATo", "AJo"]),
  ...open(40, "UTG1", "fold", ["65s", "33"]),
  ...open(25, "UTG1", "raise", ["QJo", "ATo", "AJo"]),
  ...open(25, "UTG1", "fold", ["65s", "33"]),
  ...open(15, "UTG1", "raise", ["ATo"]),
  ...open(15, "UTG1", "allin", ["AJo"]),
  ...open(15, "UTG1", "fold", ["65s", "33", "QJo"]),
  // Steal example: K9o on the button is a raise at every stack.
  ...open(100, "BTN", "raise", ["K9o"]),
  ...open(40, "BTN", "raise", ["K9o"]),
  ...open(25, "BTN", "raise", ["K9o"]),
  ...open(15, "BTN", "raise", ["K9o"]),
  // Blind defence against a button open.
  ...vsBtn(40, "BB", "call", ["Q7o", "A9o", "ATo", "KQo"]),
  ...vsBtn(40, "BB", "allin", ["22"]),
  ...vsBtn(40, "BB", "fold", ["72o"]),
  ...vsBtn(40, "SB", "fold", ["Q7o", "K9o"]),
  ...vsBtn(40, "BB", "call", ["K9o"]),
  ...vsBtn(25, "BB", "call", ["Q7o", "K9o"]),
  ...vsBtn(25, "BB", "allin", ["A9o", "ATo", "KQo", "22"]),
  ...vsBtn(25, "BB", "fold", ["72o"]),
  ...vsBtn(25, "SB", "fold", ["K9o"]),
  // Short stack, 15bb.
  ...open(100, "UTG", "raise", ["55"]),
  ...open(25, "UTG", "raise", ["55"]),
  ...open(15, "UTG", "fold", ["55", "A5o"]),
  ...open(15, "HJ", "allin", ["55"]),
  ...open(15, "BTN", "allin", ["55", "A5o", "AJo"]),
  ...open(15, "UTG", "allin", ["AJo"]),
];
