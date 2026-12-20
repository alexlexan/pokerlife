// Claims of the «bluffing» article, shared by ru/ and en/bluffing.ts. Break-even fold rates, the semi-bluff EV and the
// blocker combo count are arithmetic written out in the text; the draw's chances and the example's equities are here.
import type { Claim } from "../types";

export const CLAIMS: Claim[] = [
  // Semi-bluff EV: a flush draw on the turn has 9 outs to the river (19.6% from 46 unknown cards).
  { kind: "outs", outs: 9, from: "turn", to: "next", pct: 19.6 },
  // The river example: the button opens AQo at 100bb (pure raise in our chart).
  { kind: "chart", spot: { stack: 100, situation: "open", hero: "BTN" }, hand: "AQo", action: "raise" },
  // Flop and turn: AhQd (gutshot + two overcards) against a pair of jacks — 10 outs on the turn.
  { kind: "equity", hands: ["Ah Qd", "Jc 9c"], board: "Jh Th 4c", pct: [37.5, 62.5] },
  { kind: "equity", hands: ["Ah Qd", "Jc 9c"], board: "Jh Th 4c 2s", pct: [22.7, 77.3] },
];
