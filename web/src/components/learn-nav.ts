import { BookOpenText, Calculator, CirclePlay, Lightbulb, type LucideIcon } from "lucide-react";
import { STRATEGY_SLUGS } from "@/content/learn/strategy/list";
import { TOOL_PATH, TOOLS, type Tool } from "@/lib/learn/tools/term-tools";

type LearnNavKey = "learnBasics" | "learnStrategy" | "learnVideos" | "learnTools";

export type LearnNavItem = {
  /** `nav.<key>` is the title, `nav.<key>Hint` the line under it */
  key: LearnNavKey;
  href: string;
  icon: LucideIcon;
  /** sub-links under the item (names: `learn.tools.hub.<tool>.name`) */
  tools?: readonly { tool: Tool; href: string }[];
};

/** «Обучение» in the header dropdown (desktop) and the expandable row of the mobile menu (Doop 2H0lrkYzPD, u8tUxbrbed). */
export const learnNav = (hasVideos: boolean): readonly LearnNavItem[] => [
  { key: "learnBasics", href: "/learn", icon: BookOpenText },
  // the hub 404s while there are no articles, so the item waits for the first one
  ...(STRATEGY_SLUGS.length > 0 ? [{ key: "learnStrategy" as const, href: "/learn/strategy", icon: Lightbulb }] : []),
  ...(hasVideos ? [{ key: "learnVideos" as const, href: "/learn/videos", icon: CirclePlay }] : []),
  {
    key: "learnTools",
    href: "/learn#tools",
    icon: Calculator,
    tools: TOOLS.map((tool) => ({ tool, href: TOOL_PATH[tool] })),
  },
];

/**
 * A click on «/learn#tools» while the URL already ends in #tools: the router appends the hash again (#tools#tools)
 * and doesn't scroll, so scroll to the section ourselves. `pathname` is next-intl's, without the locale.
 */
export const scrollIfSameHash = (event: { preventDefault: () => void }, href: string, pathname: string) => {
  const [path, hash] = href.split("#");
  if (!hash || path !== pathname || window.location.hash !== `#${hash}`) return;
  event.preventDefault();
  // after the menu that holds the link has closed (a sheet locks the page scroll while it is open)
  window.setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: "smooth" }), 50);
};
