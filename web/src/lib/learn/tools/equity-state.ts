// web/src/lib/learn/tools/equity-state.ts — the equity screen's state: 9 seats × HOLE[game] cards, 5 board cards
// and the focused slot. A pick fills the focused slot and moves focus to the next empty slot of the same seat, then
// the next seat (board: the next board slot); after the last one focus is null (nothing is active).
import { DECK } from "./deck";
import { HOLE, SEATS, type Game } from "./games";
import type { Rng } from "./rng";

export type Slot = { seat: number; i: number } | { seat: "board"; i: number };
export interface EquityState { game: Game; seats: (string | null)[][]; board: (string | null)[]; focus: Slot | null }
export type EquityAction =
  | { type: "focus"; slot: Slot }
  | { type: "pick"; code: string }
  | { type: "remove"; slot: Slot }
  | { type: "game"; game: Game }
  | { type: "clear" }
  | { type: "random"; rnd: Rng }
  | { type: "load"; state: EquityState };

const seatsFor = (game: Game) => Array.from({ length: SEATS }, () => Array<string | null>(HOLE[game]).fill(null));
export const emptyState = (game: Game = "nlh"): EquityState => ({ game, seats: seatsFor(game), board: Array(5).fill(null), focus: { seat: 0, i: 0 } });

export function usedCards(s: EquityState): Set<string> {
  return new Set([...s.seats.flat(), ...s.board].filter((c): c is string => !!c));
}
const get = (s: EquityState, at: Slot) => (at.seat === "board" ? s.board[at.i] : s.seats[at.seat][at.i]);
function set(s: EquityState, at: Slot, code: string | null): EquityState {
  if (at.seat === "board") return { ...s, board: s.board.map((c, k) => (k === at.i ? code : c)) };
  const seat = at.seat;
  return { ...s, seats: s.seats.map((row, n) => (n === seat ? row.map((c, k) => (k === at.i ? code : c)) : row)) };
}

/** Next empty slot after `at` (the board does not wrap: flop order): same seat, then the following seats; on the board — the following board slots. */
export function nextEmpty(s: EquityState, at: Slot): Slot | null {
  if (at.seat === "board") {
    for (let i = at.i + 1; i < 5; i++) if (!s.board[i]) return { seat: "board", i };
    return null;
  }
  const row = s.seats[at.seat];
  for (let i = at.i + 1; i < row.length; i++) if (!row[i]) return { seat: at.seat, i };
  for (let i = 0; i < at.i; i++) if (!row[i]) return { seat: at.seat, i };
  for (let seat = at.seat + 1; seat < SEATS; seat++)
    for (let i = 0; i < s.seats[seat].length; i++) if (!s.seats[seat][i]) return { seat, i };
  return null;
}

export function reduce(s: EquityState, a: EquityAction): EquityState {
  switch (a.type) {
    case "focus":
      return { ...s, focus: a.slot };
    case "pick": {
      if (!s.focus || usedCards(s).has(a.code)) return s;
      const next = set(s, s.focus, a.code);
      return { ...next, focus: nextEmpty(next, s.focus) };
    }
    case "remove":
      return get(s, a.slot) ? { ...set(s, a.slot, null), focus: a.slot } : { ...s, focus: a.slot };
    case "game":
      return a.game === s.game ? s : { ...s, game: a.game, seats: seatsFor(a.game), focus: { seat: 0, i: 0 } };
    case "clear":
      return emptyState(s.game);
    case "random": {
      const started = s.seats.map((row, n) => (row.some(Boolean) ? n : -1)).filter((n) => n >= 0);
      const targets = [...started];
      for (let n = 0; targets.length < 2 && n < SEATS; n++) if (!targets.includes(n)) targets.push(n);
      // every target already complete → deal those seats again from scratch (their cards go back to the deck)
      const redeal = targets.every((n) => s.seats[n].every(Boolean));
      const base = redeal ? { ...s, seats: s.seats.map((row, n) => (targets.includes(n) ? row.map(() => null) : row)) } : s;
      const used = usedCards(base);
      const deck = DECK.filter((c) => !used.has(c));
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(a.rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      const seats = base.seats.map((row, n) => (targets.includes(n) ? row.map((c) => c ?? deck.pop()!) : row));
      return { ...s, seats, focus: null };
    }
    case "load":
      return a.state;
  }
}

export interface CalcInput {
  hands: { seat: number; cards: string[] }[];
  board: string[];
  /** Seat index → how many cards it still needs (seats with some but not all cards). */
  missing: Record<number, number>;
  hint: "need-hands" | "need-flop" | null;
}

export function calcInput(s: EquityState): CalcInput {
  const hands: CalcInput["hands"] = [];
  const missing: Record<number, number> = {};
  s.seats.forEach((row, seat) => {
    const have = row.filter(Boolean).length;
    if (have === row.length) hands.push({ seat, cards: row as string[] });
    else if (have) missing[seat] = row.length - have;
  });
  const board = s.board.filter((c): c is string => !!c);
  const hint = hands.length < 2 ? "need-hands" : board.length === 1 || board.length === 2 ? "need-flop" : null;
  return { hands, board, missing, hint };
}
