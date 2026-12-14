// web/src/lib/learn/quiz-cards.ts — how a quiz deal's cards look on the answer screen (PlayingCard states).
// Before the answer: plain. After it, by game:
// - hold'em, short deck: the winners' five lifted (board and hole), the rest of the board dimmed;
// - Omaha: the same, and a winner's two hole cards that don't play are dimmed (exactly two of four play);
// - razz (no board): each player's five low cards stay up (the winners' lifted), the two that don't count are dimmed.
import type { CardSpec } from "@/content/learn/types";
import type { QuizDeal } from "@/types/api";
import { parseCardCode } from "./cards";
import type { QuizGame } from "./quiz-games";

export function dealCards(game: QuizGame, deal: QuizDeal, reveal: boolean): { board: CardSpec[]; hands: CardSpec[][] } {
  if (!reveal) return { board: deal.board, hands: deal.players.map((p) => p.cards) };
  const winners = new Set(deal.winners);
  if (game === "razz") {
    return {
      board: [],
      hands: deal.players.map((p, i) => {
        const low = new Set(p.best.cards);
        return p.cards.map((c): CardSpec => (!low.has(c) ? { c, state: "dim" } : winners.has(i) ? { c, state: "win" } : c));
      }),
    };
  }
  const win = new Set(deal.winners.flatMap((i) => deal.players[i].best.cards));
  return {
    board: deal.board.map((c) => ({ c, state: win.has(c) ? "win" : "dim" })),
    hands: deal.players.map((p, i) =>
      p.cards.map((c): CardSpec => {
        if (!winners.has(i)) return c;
        if (win.has(c)) return { c, state: "win" };
        return game === "omaha" ? { c, state: "dim" } : c;
      }),
    ),
  };
}

/** A razz low read from the top card down: «8-6-4-3-2», the ace as A, the ten as 10. */
export const lowLabel = (cards: string[]) => cards.map((c) => parseCardCode(c).rank).join("-");
