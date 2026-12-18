// web/src/content/learn/strategy/list.ts — which strategy articles are live. Kept apart from registry.ts so client
// code (the header menu) can read it without bundling the chart data and the article loaders.
import type { StrategyGroup } from "./types";

export const STRATEGY: readonly { slug: string; group: StrategyGroup }[] = [{ slug: "positions", group: "basics" }];
export const STRATEGY_SLUGS: readonly string[] = STRATEGY.map((s) => s.slug);
