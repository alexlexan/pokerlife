// Claims of the «push-fold» article, shared by ru/ and en/push-fold.ts. Hands come from our 15bb open charts
// (UTG–BTN computed for 12bb and shown at 15bb; SB from GTO Wizard, with limps). There are no charts below 15bb,
// no charts for calling a shove and no Nash tables. Pure actions only; mixed hands are «sometimes» in the text.
// Equity: our calculator, exact enumeration (≈0.5 s a claim — keep the list short).
import type { Claim } from "../types";

type Act = "raise" | "allin" | "limp" | "fold";
type Seat = "UTG" | "UTG1" | "LJ" | "HJ" | "CO" | "BTN" | "SB";
const open = (hero: Seat, action: Act, hands: string[]): Claim[] =>
  hands.map((hand) => ({ kind: "chart", spot: { stack: 15, situation: "open", hero }, hand, action }));
const eq = (a: string, b: string, pct: [number, number]): Claim => ({ kind: "equity", hands: [a, b], pct });

const SEATS: Seat[] = ["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"];

export const CLAIMS: Claim[] = [
  // AA–TT and AKs: a small raise, not an all-in, from every seat UTG–BTN.
  ...SEATS.flatMap((s) => open(s, "raise", ["AA", "KK", "QQ", "JJ", "TT", "AKs"])),
  // Smallest pair shoved, by seat (openTable notes).
  ...open("UTG", "allin", ["99", "88", "77", "AQo", "KQs"]),
  ...open("UTG", "raise", ["AQs", "AKo", "ATo", "A5s", "A6s", "A7s", "A8s", "KQo", "K9s"]),
  ...open("UTG", "fold", ["66", "A9o"]),
  ...open("UTG1", "allin", ["66"]),
  ...open("UTG1", "fold", ["55"]),
  ...open("LJ", "allin", ["66"]),
  ...open("LJ", "fold", ["55"]),
  ...open("HJ", "allin", ["33"]),
  ...open("HJ", "fold", ["22"]),
  ...open("CO", "allin", ["99", "88", "77", "66", "55", "44", "33", "22", "A9o", "A8o", "A7o", "A6o", "A5o"]),
  ...open("CO", "raise", ["A4o", "A3o"]),
  ...open("CO", "fold", ["A2o"]),
  ...open("BTN", "allin", ["22", "A2o", "A7o", "K6s", "Q8s", "J8s"]),
  ...open("BTN", "allin", ["88"]),
  ...open("BTN", "raise", ["K4s", "99"]),
  ...open("BTN", "fold", ["K8o", "72o"]),
  // SB (GTO Wizard chart simplified by us, raise to 2.5bb, many limps).
  ...open("SB", "raise", ["AA"]),
  ...open("SB", "limp", ["AKs", "66"]),
  ...open("SB", "allin", ["55", "44", "33", "22", "A2o"]),
  ...open("SB", "fold", ["72o"]),
  // Calling a shove: typical matchups.
  eq("7s 7d", "Ah Kc", [55.4, 44.6]), // pair vs two overcards
  eq("2s 2d", "Ah Kc", [53, 47]), // even the smallest pair
  eq("Ah 5c", "Ad Js", [29.2, 70.8]), // dominated ace
  eq("Js Jd", "5h 5c", [79.9, 20.1]), // overpair vs underpair
  // The example hand: BB KQo against the button's A7o and against other button shoves.
  eq("Ah 7c", "Kd Qs", [57.5, 42.5]),
  eq("Kd Qs", "Kh 6h", [68.9, 31.1]),
  eq("Kd Qs", "2s 2d", [49.2, 50.8]),
];
