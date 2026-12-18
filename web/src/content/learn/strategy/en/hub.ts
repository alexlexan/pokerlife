import type { StrategyHub } from "../types";

const hub: StrategyHub = {
  h1: "How to play to win, not just by the rules",
  lead: "From positions and starting hands to ICM and push-fold: example hands on the table, numbers from our [preflop charts](/learn/tools/ranges) and links to the calculators.",
  stats: [{ value: "4", label: "topics: basics, playing the streets, tournaments, mindset" }],
  start: { title: "Where to start", note: "Beginner path · in order" },
  groups: {
    streets: { title: "Preflop and postflop", lead: "How to play a hand street by street: when to bet, what size, and when to let go." },
    tournaments: { title: "Tournaments", lead: "MTT stages, bubble pressure and short-stack play." },
    mind: { title: "Mindset", lead: "What you won't find in the charts." },
  },
  tools: {
    title: "Try it in practice",
    note: "Tools",
    items: [
      { tool: "equity", kind: "Calculator", name: "Equity", text: "How often your hand wins against your opponent's." },
      { tool: "icm", kind: "Calculator", name: "ICM", text: "What your chips are worth in cash at the final table." },
      { tool: "ranges", kind: "Charts", name: "Preflop", text: "Which hands to open from each position." },
    ],
  },
  seo: {
    title: "Poker strategy: from positions to ICM",
    description: "Poker strategy for amateurs: positions, starting hands, odds and outs, 3-bets, c-bets, bluffs, ICM and push-fold, with example hands and our charts.",
  },
};
export default hub;
