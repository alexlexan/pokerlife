// Claims of the «tells» article, shared by ru/ and en/tells.ts. A mind article: the only chart fact is the example's
// preflop open (KTo from the BTN at 100bb is a raise, to {{raise:100:BTN}}); the rest is the pot-odds arithmetic
// shown in the text (10 / 40.5 ≈ 25%). Tells are attributed to the sources listed in the article, never percentages.
import type { Claim } from "../types";

export const CLAIMS: Claim[] = [{ kind: "chart", spot: { stack: 100, situation: "open", hero: "BTN" }, hand: "KTo", action: "raise" }];
