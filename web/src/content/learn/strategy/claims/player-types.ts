// Chart claims of the «player-types» article, shared by ru/ and en/player-types.ts. Only default-opponent facts: Claim
// has no opponent field, so what the 40/25bb «fish»/«reg» layers change is told qualitatively in the text.
import type { Claim } from "../types";

const open = (hero: "UTG" | "BTN", hand: string, action: "raise" | "fold"): Claim => ({
  kind: "chart",
  spot: { stack: 100, situation: "open", hero },
  hand,
  action,
});

export const CLAIMS: Claim[] = [
  // «Фиш»: hands a recreational player enters with that our open charts fold even on the button.
  open("BTN", "K7o", "fold"),
  open("BTN", "Q7o", "fold"),
  // «Каким игроком быть новичку»: TAG = our charts.
  open("UTG", "AJo", "raise"),
  open("UTG", "ATo", "fold"),
  open("BTN", "A2o", "raise"),
];
