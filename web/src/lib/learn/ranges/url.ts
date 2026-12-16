// web/src/lib/learn/ranges/url.ts — the chosen spot in the query string. Anything invalid → null (the page opens
// DEFAULT_SPOT); a valid spot with no chart is the page's business, not the parser's.
import { OPPONENTS, POSITIONS, SITUATIONS, STACKS, type Opponent, type Position, type Spot } from "./model";

export const RANGE_KEYS = ["stack", "sit", "hero", "vs", "opp"] as const;
export type RangeState = { spot: Spot; opp: Opponent };

const pos = (v: string | null) => (POSITIONS as readonly string[]).includes(v ?? "") ? (v as Position) : null;

export function spotToQuery({ spot, opp }: RangeState): string {
  const q = new URLSearchParams({ stack: String(spot.stack), sit: spot.situation, hero: spot.hero });
  if (spot.villain) q.set("vs", spot.villain);
  if (opp !== "default") q.set("opp", opp);
  return q.toString();
}

export function spotFromQuery(q: URLSearchParams): RangeState | null {
  const stack = Number(q.get("stack"));
  const situation = q.get("sit");
  const hero = pos(q.get("hero"));
  const opp = q.get("opp") ?? "default";
  if (!(STACKS as readonly number[]).includes(stack) || !(SITUATIONS as readonly string[]).includes(situation ?? "") || !hero) return null;
  if (!(OPPONENTS as readonly string[]).includes(opp)) return null;
  const spot = { stack, situation, hero } as Spot;
  if (situation === "vsOpen") {
    const villain = pos(q.get("vs"));
    if (!villain || POSITIONS.indexOf(villain) >= POSITIONS.indexOf(hero)) return null;
    spot.villain = villain;
  }
  return { spot, opp: opp as Opponent };
}
