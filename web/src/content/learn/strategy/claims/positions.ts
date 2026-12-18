// Chart claims of the «positions» article, shared by ru/ and en/positions.ts: one list, so the two locales can't
// check different facts (strategy.test.ts compares them). Pattern for every article: claims/<slug>.ts.
import type { Claim } from "../types";

const open = (hero: "UTG" | "UTG1" | "LJ" | "HJ" | "CO" | "BTN", hand: string, action: "raise" | "fold"): Claim => ({
  kind: "chart",
  spot: { stack: 100, situation: "open", hero },
  hand,
  action,
});
const vsBtn = (hero: "SB" | "BB", hand: string, action: "call" | "fold"): Claim => ({
  kind: "chart",
  spot: { stack: 40, situation: "vsOpen", hero, villain: "BTN" },
  hand,
  action,
});

export const CLAIMS: Claim[] = [
  // Example hand: K9o.
  open("UTG", "K9o", "fold"),
  open("CO", "K9o", "fold"),
  open("BTN", "K9o", "raise"),
  // openTable, UTG.
  open("UTG", "44", "raise"),
  open("UTG", "33", "fold"),
  open("UTG", "A3s", "raise"),
  open("UTG", "A2s", "fold"),
  open("UTG", "KQs", "raise"),
  open("UTG", "QJs", "raise"),
  open("UTG", "JTs", "raise"),
  open("UTG", "AJo", "raise"),
  open("UTG", "ATo", "fold"),
  open("UTG", "KQo", "raise"),
  open("UTG", "KJo", "fold"),
  // UTG+1.
  open("UTG1", "33", "raise"),
  open("UTG1", "A2s", "raise"),
  open("UTG1", "ATo", "raise"),
  open("UTG1", "KJo", "raise"),
  open("UTG", "K9s", "fold"),
  open("UTG1", "K9s", "raise"),
  open("UTG", "J9s", "fold"),
  open("UTG1", "J9s", "raise"),
  open("UTG", "98s", "fold"),
  open("UTG1", "98s", "raise"),
  open("UTG", "65s", "fold"),
  open("UTG1", "65s", "raise"),
  // LJ.
  open("UTG1", "87s", "fold"),
  open("LJ", "87s", "raise"),
  open("UTG1", "76s", "fold"),
  open("LJ", "76s", "raise"),
  open("UTG1", "54s", "fold"),
  open("LJ", "54s", "raise"),
  open("UTG1", "QJo", "fold"),
  open("LJ", "QJo", "raise"),
  // HJ.
  open("LJ", "22", "fold"),
  open("HJ", "22", "raise"),
  open("LJ", "A9o", "fold"),
  open("HJ", "A9o", "raise"),
  open("LJ", "KTo", "fold"),
  open("HJ", "KTo", "raise"),
  // CO.
  open("HJ", "A8o", "fold"),
  open("CO", "A8o", "raise"),
  open("HJ", "A7o", "fold"),
  open("CO", "A7o", "raise"),
  open("HJ", "A5o", "fold"),
  open("CO", "A5o", "raise"),
  open("HJ", "QTo", "fold"),
  open("CO", "QTo", "raise"),
  open("HJ", "JTo", "fold"),
  open("CO", "JTo", "raise"),
  open("HJ", "K2s", "fold"),
  open("CO", "K2s", "raise"),
  open("CO", "A6o", "fold"),
  // BTN.
  open("CO", "K8o", "fold"),
  open("BTN", "K8o", "raise"),
  open("CO", "Q9o", "fold"),
  open("BTN", "Q9o", "raise"),
  open("CO", "J9o", "fold"),
  open("BTN", "J9o", "raise"),
  open("CO", "T9o", "fold"),
  open("BTN", "T9o", "raise"),
  open("BTN", "A6o", "raise"),
  open("BTN", "A4o", "raise"),
  open("BTN", "A3o", "raise"),
  open("CO", "A2o", "fold"),
  open("BTN", "A2o", "raise"),
  open("CO", "J4s", "fold"),
  open("BTN", "J4s", "raise"),
  open("CO", "T5s", "fold"),
  open("BTN", "T5s", "raise"),
  // Blinds against a button open (40bb charts: there are no 100bb defence charts).
  vsBtn("SB", "Q7o", "fold"),
  vsBtn("BB", "Q7o", "call"),
];
