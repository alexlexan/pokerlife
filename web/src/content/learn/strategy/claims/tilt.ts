// Claims of the «tilt» article, shared by ru/ and en/tilt.ts. The article is mostly advice from the sources it cites
// (PokerNews, Card Player, Jared Tendler's book excerpt); the only numbers it rests on are the AA vs KK equities of the
// variance example (our calculator) and the two «outside your chart» hands (100bb open chart, UTG: pure fold).
import type { Claim } from "../types";

export const CLAIMS: Claim[] = [
  { kind: "equity", hands: ["As Ad", "Kc Kh"], pct: [81.3, 18.7] },
  { kind: "equity", hands: ["As Ad", "Kc Kh"], board: "9s 7d 2c 4h", pct: [95.5, 4.5] },
  { kind: "chart", spot: { stack: 100, situation: "open", hero: "UTG" }, hand: "K7o", action: "fold" },
  { kind: "chart", spot: { stack: 100, situation: "open", hero: "UTG" }, hand: "Q9o", action: "fold" },
];
