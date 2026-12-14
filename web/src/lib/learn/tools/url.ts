// web/src/lib/learn/tools/url.ts — the calculators' state in the query string (shareable links, «посчитать в
// калькуляторе» links from the glossary). Anything invalid → null: the page opens its default state.
import { isCode } from "./deck";
import { emptyState, type EquityState } from "./equity-state";
import { HOLE, SEATS, isGame } from "./games";
import { MAX_PLAYERS, parseAmount, type IcmState } from "./icm-state";

/** The query params each calculator owns; anything else in the URL (utm_source…) is left alone. */
export const EQUITY_KEYS = ["g", "h", "b"] as const;
export const ICM_KEYS = ["s", "p", "n"] as const;

/** `query` (the tool's params, "" = none) merged with the params of `current` that are not the tool's. */
export function mergeQuery(current: string, query: string, keys: readonly string[]): string {
  const out = new URLSearchParams(query);
  new URLSearchParams(current).forEach((v, k) => {
    if (!keys.includes(k)) out.append(k, v);
  });
  return out.toString();
}

const NAME_MAX = 24;
const cleanName = (n: string) => n.replace(/,/g, " ").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
const amount = (s: string) => String(parseAmount(s) ?? "");
const split2 = (s: string) => s.match(/.{1,2}/g) ?? [];

export function equityToQuery(s: EquityState): string {
  const seats = s.seats.map((row) => row.filter(Boolean).join(""));
  while (seats.length && !seats[seats.length - 1]) seats.pop();
  const q = new URLSearchParams({ g: s.game });
  if (seats.length) q.set("h", seats.join(","));
  const board = s.board.filter(Boolean).join("");
  if (board) q.set("b", board);
  return q.toString();
}

export function equityFromQuery(q: URLSearchParams): EquityState | null {
  const g = q.get("g");
  if (!isGame(g)) return null;
  const seatStr = (q.get("h") ?? "").split(",");
  const boardCards = split2(q.get("b") ?? "");
  if (seatStr.length > SEATS || boardCards.length > 5) return null;
  const s = emptyState(g);
  const seen = new Set<string>();
  const ok = (c: string) => isCode(c) && !seen.has(c) && !!seen.add(c);
  for (let n = 0; n < seatStr.length; n++) {
    const cards = split2(seatStr[n]);
    if (cards.length > HOLE[g] || !cards.every(ok)) return null;
    cards.forEach((c, i) => (s.seats[n][i] = c));
  }
  if (!boardCards.every(ok)) return null;
  boardCards.forEach((c, i) => (s.board[i] = c));
  return { ...s, focus: null };
}

export function icmToQuery(s: IcmState): string {
  const q = new URLSearchParams({ s: s.players.map((p) => amount(p.stack)).join(","), p: s.payouts.map(amount).join(",") });
  if (s.players.some((p) => p.name)) q.set("n", s.players.map((p) => cleanName(p.name)).join(","));
  return q.toString();
}

export function icmFromQuery(q: URLSearchParams): IcmState | null {
  const stacks = (q.get("s") ?? "").split(",");
  const payouts = (q.get("p") ?? "").split(",");
  const names = (q.get("n") ?? "").split(",");
  const num = /^\d{0,12}$/;
  if (stacks.length < 2 || stacks.length > MAX_PLAYERS || payouts.length > MAX_PLAYERS) return null;
  if (![...stacks, ...payouts].every((x) => num.test(x))) return null;
  return { players: stacks.map((stack, i) => ({ stack, name: cleanName(names[i] ?? "") })), payouts };
}
