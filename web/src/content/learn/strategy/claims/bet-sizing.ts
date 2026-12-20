// Claims of the «bet-sizing» article, shared by ru/ and en/bet-sizing.ts. Pot-odds and SPR arithmetic is written out
// in the text; the draw's chances come from here (outs: combinatorics; equity: our calculator).
import type { Claim } from "../types";

export const CLAIMS: Claim[] = [
  // Protection: a flush draw on the turn has 9 outs to the river (19.6% from 46 unknown cards).
  { kind: "outs", outs: 9, from: "turn", to: "next", pct: 19.6 },
  // The same hands with known cards: top pair vs the flush draw on the turn and on the flop.
  { kind: "equity", hands: ["As Kd", "Jh Th"], board: "Kh 7h 2c 4s", pct: [79.5, 20.5] },
  { kind: "equity", hands: ["As Kd", "Jh Th"], board: "Kh 7h 2c", pct: [60.5, 39.5] },
];
