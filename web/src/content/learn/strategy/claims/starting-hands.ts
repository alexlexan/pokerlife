// Claims of the «starting-hands» article, shared by ru/ and en/starting-hands.ts: chart facts behind the hand-group
// table and the examples, combinatorics of the notation section and the equities quoted in the text.
import type { Claim } from "../types";

type Seat = "UTG" | "UTG1" | "LJ" | "HJ" | "CO" | "BTN";
const open = (hero: Seat, hand: string, action: "raise" | "fold"): Claim => ({
  kind: "chart",
  spot: { stack: 100, situation: "open", hero },
  hand,
  action,
});
/** «Opened from `hero` on, folded one seat earlier». */
const from = (prev: Seat | null, hero: Seat, hand: string): Claim[] => [...(prev ? [open(prev, hand, "fold")] : []), open(hero, hand, "raise")];
type Hero40 = "UTG1" | "LJ" | "HJ" | "CO" | "BTN" | "SB" | "BB";
const vs = (villain: "UTG" | "UTG1", hero: Hero40, hand: string, action: "raise" | "call" | "fold"): Claim => ({
  kind: "chart",
  spot: { stack: 40, situation: "vsOpen", hero, villain },
  hand,
  action,
});
const vsUtg = (hero: Hero40, hand: string, action: "raise" | "call" | "fold") => vs("UTG", hero, hand, action);
const open40 = (hand: string): Claim => ({ kind: "chart", spot: { stack: 40, situation: "open", hero: "UTG" }, hand, action: "raise" });

export const CLAIMS: Claim[] = [
  // Table, «Премиум» and «Сильные»: opened from UTG (so from every seat).
  ...["AA", "KK", "QQ", "AKs", "AKo"].map((h) => open("UTG", h, "raise")),
  ...["JJ", "TT", "AQs", "AQo", "AJs", "AJo", "KQs", "KQo", "ATs", "KJs", "KTs", "QJs", "QTs", "JTs"].map((h) => open("UTG", h, "raise")),
  // «Спекулятивные»: pairs, suited aces, suited connectors and one-gappers.
  ...["99", "44", "A9s", "A5s", "A3s", "T9s"].map((h) => open("UTG", h, "raise")),
  ...from("UTG", "UTG1", "33"),
  ...from("UTG", "UTG1", "A2s"),
  ...from("UTG", "UTG1", "98s"),
  ...from("UTG", "UTG1", "65s"),
  ...from("UTG", "UTG1", "J9s"),
  ...from("UTG1", "LJ", "87s"),
  ...from("UTG1", "LJ", "76s"),
  ...from("UTG1", "LJ", "54s"),
  ...from("UTG1", "LJ", "97s"),
  ...from("UTG1", "LJ", "T8s"),
  ...from("LJ", "HJ", "22"),
  ...from("LJ", "HJ", "86s"),
  ...from("HJ", "CO", "75s"),
  ...from("HJ", "CO", "64s"),
  ...from("CO", "BTN", "53s"),
  ...from("CO", "BTN", "43s"),
  // «Маргинальные»: offsuit broadways and aces, small suited kings.
  ...from("UTG", "UTG1", "ATo"),
  ...from("UTG", "UTG1", "KJo"),
  ...from("UTG1", "LJ", "QJo"),
  open("UTG", "A9o", "fold"),
  ...from("LJ", "HJ", "A9o"),
  ...from("LJ", "HJ", "KTo"),
  ...from("HJ", "CO", "QTo"),
  ...from("HJ", "CO", "JTo"),
  ...from("HJ", "CO", "A8o"),
  ...from("HJ", "CO", "A7o"),
  ...from("HJ", "CO", "A5o"),
  ...from("HJ", "CO", "K5s"),
  ...from("HJ", "CO", "K2s"),
  ...from("CO", "BTN", "A6o"),
  ...from("CO", "BTN", "A4o"),
  ...from("CO", "BTN", "A2o"),
  ...from("CO", "BTN", "K9o"),
  ...from("CO", "BTN", "Q9o"),
  ...from("CO", "BTN", "J9o"),
  ...from("CO", "BTN", "T9o"),
  // «Мусор»: folded even on the button.
  ...["72o", "83o", "94o", "K7o", "Q8o", "J8o", "T8o", "98o", "76o", "63s", "32s"].map((h) => open("BTN", h, "fold")),
  // Suited vs offsuit in the charts: K9s from UTG+1, K9o only from the button (K9o: from() above).
  ...from("UTG", "UTG1", "K9s"),
  // Notation: combos and how often a hand comes.
  { kind: "combos", hand: "AA", oneIn: 221 },
  { kind: "combos", hand: "pair", oneIn: 17 },
  { kind: "combos", hand: "AKs", oneIn: 332 },
  { kind: "combos", hand: "AKo", oneIn: 111 },
  // Premium: AK against QQ. Preflop equities take ~0.5 s each: keep them few (the test has a 5 s timeout).
  { kind: "equity", hands: ["Ac Kd", "Qh Qs"], pct: [43, 57] },
  // Kicker and domination.
  { kind: "equity", hands: ["Ah Kc", "Ad Qs"], pct: [74, 26] },
  { kind: "equity", hands: ["As Kc", "Ah Qd"], board: "Ac 7s 2h", pct: [87, 13] },
  // A pair has no kicker: 22 against AK is close to a coin flip.
  { kind: "equity", hands: ["2c 2d", "Ah Ks"], pct: [53, 47] },
  // Suited vs offsuit: JT against AK.
  { kind: "equity", hands: ["Jh Th", "Ac Kd"], pct: [41, 59] },
  { kind: "equity", hands: ["Jd Tc", "As Kh"], pct: [37, 63] },
  // Facing a raise (40bb: there are no 100bb defence charts): KJo against a UTG open.
  open40("AKo"),
  open40("AJo"),
  open40("KQo"),
  ...(["UTG1", "LJ", "HJ", "CO", "BTN", "SB"] as const).map((h) => vsUtg(h, "KJo", "fold")),
  vsUtg("BB", "KJo", "call"),
  // Kicker section: KJo folds to an early raise (UTG+1 too), AQo is never folded (pure spots: raise / call).
  ...(["CO", "BTN"] as const).map((h) => vs("UTG1", h, "KJo", "fold")),
  vs("UTG1", "BB", "KJo", "call"),
  vsUtg("UTG1", "AQo", "raise"),
  vsUtg("CO", "AQo", "call"),
  vsUtg("SB", "AQo", "call"),
  vs("UTG1", "SB", "AQo", "call"),
  // Premium hands re-raise a UTG open (40bb).
  ...["AA", "KK", "QQ", "AKs", "AKo"].map((h) => vsUtg("CO", h, "raise")),
  // Mistakes: A5o is folded from every seat before the cutoff.
  ...(["UTG", "UTG1", "LJ", "HJ"] as const).map((h) => open(h, "A5o", "fold")),
];
