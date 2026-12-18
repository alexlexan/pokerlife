// Claims of the «folding» article, shared by ru/ and en/folding.ts: the preflop folds against a raise (40bb vsOpen
// charts, SPR; there are no 100bb vsOpen charts), the 100bb open facts of the river example, and the outs of the
// draw section (turn → river, 46 unknown cards). Pot-odds arithmetic is written out in the text.
import type { Claim } from "../types";

type Seat = "UTG" | "CO" | "BTN" | "BB";
const vs = (hero: Seat, villain: Seat, action: "call" | "fold", hands: string[]): Claim[] =>
  hands.map((hand) => ({ kind: "chart", spot: { stack: 40, situation: "vsOpen", hero, villain }, hand, action }));
const open = (hero: "UTG" | "BTN", hand: string, action: "raise" | "fold"): Claim => ({
  kind: "chart",
  spot: { stack: 100, situation: "open", hero },
  hand,
  action,
});

/** Offsuit hands the cutoff and the button fold against a 40bb UTG open, while the big blind calls them. */
const DOMINATED = ["KJo", "QJo", "KTo", "A9o"];

export const CLAIMS: Claim[] = [
  // «Why folding»: KJo is not opened from UTG at 100bb.
  open("UTG", "KJo", "fold"),
  // «Folding against a raise», 40bb.
  ...vs("CO", "UTG", "fold", DOMINATED),
  ...vs("BTN", "UTG", "fold", DOMINATED),
  ...vs("BB", "UTG", "call", DOMINATED),
  ...vs("BTN", "CO", "call", ["KJo"]),
  ...vs("CO", "UTG", "fold", ["44", "33", "22"]),
  // «Folding draws»: open-ender 8 outs and gutshot 4 outs, turn → river.
  { kind: "outs", outs: 8, from: "turn", to: "next", pct: 17.4 },
  { kind: "outs", outs: 4, from: "turn", to: "next", pct: 8.7 },
  // River example: AKo opened from the button.
  open("BTN", "AKo", "raise"),
];
