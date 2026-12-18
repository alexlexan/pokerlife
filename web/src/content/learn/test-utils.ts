// Shared by the content tests: every face-up or face-down card a block lists (valid-code check).
import type { Block } from "./types";

export const allCards = (b: Block) =>
  b.t === "cards" ? b.cards
  : b.t === "pokerTable" ? [...b.board, ...(b.board2 ?? []), ...b.seats.flatMap((s) => s.cards)]
  : b.t === "handRanks" ? b.rows.flatMap((r) => r.cards)
  : b.t === "versus" ? [...b.board, ...b.sides.flatMap((s) => s.cards)]
  : b.t === "grid" ? b.items.flatMap((it) => it.cards ?? [])
  : [];
