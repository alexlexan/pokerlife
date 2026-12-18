// web/src/content/learn/strategy/types.ts — «Стратегия»: статьи и хаб. RU и EN одной статьи — одна структура
// (strategy.test.ts), различаются только строки.
import type { Action, Spot } from "@/lib/learn/ranges/model";
import type { LearnPage, Rich } from "../types";

export type StrategyGroup = "basics" | "streets" | "tournaments" | "mind";
export const STRATEGY_GROUPS: readonly StrategyGroup[] = ["basics", "streets", "tournaments", "mind"];

/** Факт, на котором держится текст; strategy.test.ts проверяет каждый (lib/learn/strategy/claims.ts). */
export type Claim =
  | { kind: "chart"; spot: Spot; hand: string; action: Action }
  | { kind: "outs"; outs: number; from: "flop" | "turn"; to: "next" | "river"; pct: number }
  | { kind: "combos"; hand: string | "pair"; oneIn: number }
  | { kind: "equity"; hands: string[]; board?: string; pct: number[] }
  | { kind: "icm"; stacks: number[]; payouts: number[]; equity: number[] };

export interface StrategyPage extends Omit<LearnPage, "tile" | "related"> {
  group: StrategyGroup;
  /** «Главное» после лида, 3–5 пунктов. */
  takeaways: Rich[];
  /** Строка карточки (хаб, «Читайте также», «Подробнее в стратегии» в глоссарии). */
  card: string;
  /** 3 статьи стратегии. */
  related: string[];
  /** Слаги терминов глоссария, которые статья объясняет (их страницы ссылаются сюда). */
  terms: string[];
  claims: Claim[];
  /** «Источники и проверка» в конце статьи. */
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
