// web/src/lib/learn/ranges/charts.ts — the charts shown on /learn/tools/ranges (charts.json; v1 — SPR BB defense).
import data from "@/content/learn/ranges/charts.json";
import { POSITIONS, type Chart, type Spot } from "./model";

export const CHARTS = data.charts as unknown as Chart[];
/** Opens /learn/tools/ranges with no query: 25bb, BB against a button open. */
export const DEFAULT_SPOT: Spot = { stack: 25, situation: "vsOpen", hero: "BB", villain: "BTN" };

export const findChart = (s: Spot): Chart | undefined =>
  CHARTS.find((c) => c.stack === s.stack && c.situation === s.situation && c.hero === s.hero && c.villain === s.villain);

/** Charts matching the given fields, in seat order (hero, then villain). */
export const spotsWith = (s: Partial<Spot>): Chart[] =>
  CHARTS.filter((c) => (Object.keys(s) as (keyof Spot)[]).every((k) => c[k] === s[k])).sort(
    (a, b) => POSITIONS.indexOf(a.hero) - POSITIONS.indexOf(b.hero) || POSITIONS.indexOf(a.villain ?? "UTG") - POSITIONS.indexOf(b.villain ?? "UTG"),
  );
