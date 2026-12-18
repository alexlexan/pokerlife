// web/src/content/learn/strategy/list.ts — which strategy articles are live. Kept apart from registry.ts so client
// code (the header menu) can read it without bundling the chart data and the article loaders.
import type { StrategyGroup } from "./types";

export const STRATEGY: readonly { slug: string; group: StrategyGroup }[] = [
  { slug: "positions", group: "basics" },
  { slug: "starting-hands", group: "basics" },
  { slug: "odds-and-outs", group: "basics" },
  { slug: "bankroll", group: "basics" },
  { slug: "player-types", group: "basics" },
  { slug: "3-bet", group: "streets" },
  { slug: "hand-ranges", group: "streets" },
  { slug: "c-bet", group: "streets" },
  { slug: "bet-sizing", group: "streets" },
  { slug: "value-betting", group: "streets" },
  { slug: "bluffing", group: "streets" },
  { slug: "check-raise", group: "streets" },
  { slug: "folding", group: "streets" },
  { slug: "mtt-stages", group: "tournaments" },
  { slug: "icm-bubble", group: "tournaments" },
  { slug: "push-fold", group: "tournaments" },
  { slug: "tilt", group: "mind" },
  { slug: "tells", group: "mind" },
];
export const STRATEGY_SLUGS: readonly string[] = STRATEGY.map((s) => s.slug);
