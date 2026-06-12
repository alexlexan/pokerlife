export const CATEGORY_COLORS: { [key: string]: { bg: string; color: string } | undefined } = {
  EVENTS:    { bg: "#1a2a1a", color: "#4ade80" },
  EDUCATION: { bg: "#1a1a2e", color: "#818cf8" },
  HIGHLIGHTS:{ bg: "#2a1e0a", color: "#fbbf24" },
  OFFLINE:   { bg: "#2a0f0f", color: "#f87171" },
  LIFE:      { bg: "#0a1e2a", color: "#38bdf8" },
  ANALYSIS:  { bg: "#161a1f", color: "#94a3b8" },
};

export const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;
export type Category = typeof CATEGORIES[number];
