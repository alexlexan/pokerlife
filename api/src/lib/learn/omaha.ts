// api/src/lib/learn/omaha.ts — Omaha: the best hand of exactly two hole cards and three board cards (6 × 10 tries).
import { bestHand, compareHands, type Card, type Hand } from "./hands";

export function omahaBest(hole: Card[], board: Card[]): Hand {
  if (hole.length !== 4 || board.length !== 5) throw new Error("omahaBest needs 4 hole cards and 5 board cards");
  let best: Hand | null = null;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++)
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 5; c++) {
      const h = bestHand([hole[i], hole[j], board[a], board[b], board[c]]);
      if (!best || compareHands(h, best) > 0) best = h;
    }
  return best!;
}
