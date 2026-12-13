// api/src/lib/achievements/medal.ts — the ring of an achievement at a tier, and the 3 for the /me showcase.
import { achievementByKey, maxTier, type Achievement } from "./catalog";

export type Medal = "locked" | "bronze" | "silver" | "gold" | "special";

export function medalOf(a: Achievement, tier: number): Medal {
  if (tier <= 0) return "locked";
  if (a.rarity === "special") return "special";
  const left = maxTier(a) - tier;
  return left <= 0 ? "gold" : left === 1 ? "silver" : "bronze";
}

/** Points credited for tiers 1..tier. */
export const earnedIn = (a: Achievement, tier: number): number => a.tiers.slice(0, tier).reduce((s, x) => s + x.points, 0);

const RANK: Record<Medal, number> = { special: 4, gold: 3, silver: 2, bronze: 1, locked: 0 };

/** Earned achievements: by medal, then points earned in it, then display number. Unknown keys are skipped. */
export function pickShowcase(rows: { key: string; tier: number }[], n = 3): string[] {
  return rows
    .flatMap((r) => {
      const a = achievementByKey(r.key);
      return a && r.tier > 0 ? [{ a, medal: medalOf(a, r.tier), pts: earnedIn(a, r.tier) }] : [];
    })
    .sort((x, y) => RANK[y.medal] - RANK[x.medal] || y.pts - x.pts || x.a.number - y.a.number)
    .slice(0, n)
    .map((x) => x.a.key);
}
