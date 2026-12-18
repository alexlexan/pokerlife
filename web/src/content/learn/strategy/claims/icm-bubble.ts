// Claims of the «icm-bubble» article, shared by ru/ and en/icm-bubble.ts. Every dollar figure in the text is an ICM
// equity from our calculator (lib/learn/tools/icm.ts); the needed-equity percentages are arithmetic on these numbers,
// written out in the text (blinds and antes left out of the toy examples, as the text says). Stacks of a player who
// busts are dropped from the list (they get $0).
import type { Claim } from "../types";

/** Bubble example: 4 players, 3 paid, prize pool $1,000. */
const BUBBLE = [500, 300, 200];
/** Final-table example: 5 players, a made-up payout ladder summing to $1,000. */
const FINAL = [400, 250, 170, 110, 70];
/** Satellite example: 4 players, 3 equal seats worth $500 each. */
const SEATS = [500, 500, 500];

const icm = (stacks: number[], payouts: number[], equity: number[]): Claim => ({ kind: "icm", stacks, payouts, equity });

export const CLAIMS: Claim[] = [
  // «Example»: the bubble table, chips vs money.
  icm([4000, 3000, 2000, 1000], BUBBLE, [336.0, 294.9, 235.9, 133.2]),
  // «Risk premium»: the big stack (4,000) shoves; who calls and what happens.
  icm([1000, 6000, 2000, 1000], BUBBLE, [166.6, 404.5, 262.2, 166.6]), // medium calls and wins
  icm([7000, 2000, 1000], BUBBLE, [435.3, 308.9, 255.8]), // medium calls and busts
  icm([2000, 3000, 4000, 1000], BUBBLE, [235.9, 294.9, 336.0, 133.2]), // the 2,000 stack calls and wins
  icm([6000, 3000, 1000], BUBBLE, [412.4, 338.3, 249.3]), // the 2,000 stack calls and busts
  icm([3000, 3000, 2000, 2000], BUBBLE, [282.1, 282.1, 217.9, 217.9]), // the short stack calls and wins
  icm([5000, 3000, 2000], BUBBLE, [383.9, 327.5, 288.6]), // the short stack calls and busts
  // The medium stack calls the short stack's shove.
  icm([4000, 4000, 2000], BUBBLE, [356.7, 356.7, 286.7]),
  icm([4000, 2000, 2000, 2000], BUBBLE, [330.0, 223.3, 223.3, 223.3]),
  // Known-hand illustration: QQ vs AKo is short of 72.9%, AA vs KK is above it.
  { kind: "equity", hands: ["Qs Qh", "As Kd"], pct: [56.8, 43.2] },
  { kind: "equity", hands: ["As Ah", "Ks Kh"], pct: [82.6, 17.4] },
  // «Final table»: the two biggest stacks collide; everyone else gains.
  icm([10000, 8000, 4000, 2000, 1000], FINAL, [281.3, 260.0, 198.7, 148.5, 111.6]),
  icm([18000, 4000, 2000, 1000], FINAL, [353.7, 235.2, 189.3, 151.8]),
  // «Satellites»: equal seats.
  icm([5000, 3000, 1500, 500], SEATS, [487.2, 465.0, 396.0, 151.8]),
  icm([5500, 3000, 1500], SEATS, [500, 500, 500]), // the big stack calls the 500 shove and wins
  icm([4500, 3000, 1500, 1000], SEATS, [473.0, 442.5, 339.8, 244.8]), // … and loses
  icm([5000, 4500, 500], SEATS, [500, 500, 500]), // the 3,000 stack calls a 1,500 shove and wins
  icm([5000, 1500, 3000, 500], SEATS, [487.2, 396.0, 465.0, 151.8]), // … and loses
];
