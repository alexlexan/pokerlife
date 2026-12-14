// web/src/lib/learn/quiz-cards.ts — how a quiz deal's cards look on the answer screen (PlayingCard states).
// Before the answer: plain. After it, by game:
// - hold'em, short deck: the winners' five lifted (board and hole), the rest of the board dimmed;
// - Omaha: the same, and a winner's two hole cards that don't play are dimmed (exactly two of four play);
// - razz (no board): each player's five low cards stay up (the winners' lifted), the two that don't count are dimmed;
// - stud (no board, open cards only): the first to act's deciding cards lifted (studDeciding), the rest plain;
// - Omaha hi-lo: as Omaha, by the hi (the first step; the old fields repeat it).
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
  if (game === "stud") {
    const first = deal.winners[0];
    const lift = new Set(studDeciding(deal.players[first].best.cards, deal.reason));
    return { board: [], hands: deal.players.map((p, i) => p.cards.map((c): CardSpec => (i === first && lift.has(c) ? { c, state: "win" } : c))) };
  }
  const win = new Set(deal.winners.flatMap((i) => deal.players[i].best.cards));
  return {
    board: deal.board.map((c) => ({ c, state: win.has(c) ? "win" : "dim" })),
    hands: deal.players.map((p, i) =>
      p.cards.map((c): CardSpec => {
        if (!winners.has(i)) return c;
        if (win.has(c)) return { c, state: "win" };
        return game === "omaha" || game === "omaha-hi-lo" ? { c, state: "dim" } : c;
      }),
    ),
  };
}

/**
 * Stud: the open cards of the first to act that decided it. `best` — its open hand ordered by groups (made ranks first,
 * then kickers high to low). The made groups always count; a rank further down counts when the reason names it
 * (`up` pos — the deciding group: a kicker, or the second card of a high-card hand).
 */
export function studDeciding(best: string[], reason: QuizDeal["reason"]): string[] {
  const groups: string[][] = [];
  for (const c of best) {
    const g = groups.find((x) => x[0][0] === c[0]);
    if (g) g.push(c);
    else groups.push([c]);
  }
  const made = groups.filter((g) => g.length > 1).length;
  const upto = Math.max(made, reason.kind === "up" ? reason.pos : 1);
  return groups.slice(0, upto).flat();
}

type T = (key: string, values?: Record<string, string | number>) => string;

/**
 * Stud: the caption under a row's name after the answer (`t` — the `learn` translator). Third street: «бринг-ин» on
 * the first to act only (the door cards say the rest); later: the open hand — «пара девяток», «две пары», «K-Q-7».
 */
export function studLabel(t: T, deal: QuizDeal, i: number): string | undefined {
  const p = deal.players[i];
  if (p.cards.length === 1) return deal.winners[0] === i ? t("quiz.bringInLabel") : undefined;
  return t("quiz.upLabel", { category: p.best.category, of: t("quiz.ranksOf", { rank: p.best.cards[0][0] }), cards: lowLabel(p.best.cards) });
}

/** A razz low read from the top card down: «8-6-4-3-2», the ace as A, the ten as 10. */
export const lowLabel = (cards: string[]) => cards.map((c) => parseCardCode(c).rank).join("-");
