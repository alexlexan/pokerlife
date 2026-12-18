// web/src/content/learn/strategy/types.ts — Strategy: articles and hub. RU and EN of one article share one structure
// (strategy.test.ts); only the strings differ.
import type { Action, Spot } from "@/lib/learn/ranges/model";
import type { LearnPage, Rich } from "../types";

export type StrategyGroup = "basics" | "streets" | "tournaments" | "mind";
export const STRATEGY_GROUPS: readonly StrategyGroup[] = ["basics", "streets", "tournaments", "mind"];

/** A fact the text rests on; strategy.test.ts checks each one (lib/learn/strategy/claims.ts). */
export type Claim =
  | { kind: "chart"; spot: Spot; hand: string; action: Action }
  | { kind: "outs"; outs: number; from: "flop" | "turn"; to: "next" | "river"; pct: number }
  | { kind: "combos"; hand: string | "pair"; oneIn: number }
  | { kind: "equity"; hands: string[]; board?: string; pct: number[] }
  | { kind: "icm"; stacks: number[]; payouts: number[]; equity: number[] };

export interface StrategyPage extends Omit<LearnPage, "tile" | "related"> {
  group: StrategyGroup;
  /** ISO date of the first publication (datePublished); defaults to `updated`. */
  published?: string;
  /** «Key points» after the lead, 3–5 items. */
  takeaways: Rich[];
  /** Card line (hub, «Read also», «More in strategy» on glossary pages). */
  card: string;
  /** 3 strategy articles. */
  related: string[];
  /** Glossary term slugs the article explains (their pages link here). */
  terms: string[];
  claims: Claim[];
  /** «Sources and checks» at the end of the article. */
  sources: Rich[];
}

export interface StrategyHub {
  h1: string;
  lead: Rich;
  stats: { value: string; label: string }[];
  start: { title: string; note: string };
  groups: Record<Exclude<StrategyGroup, "basics">, { title: string; lead: string }>;
  tools: { title: string; note: string; items: { tool: "equity" | "icm" | "ranges"; kind: string; name: string; text: string }[] };
  seo: { title: string; description: string };
}
