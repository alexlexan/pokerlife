// web/src/lib/learn/link-title.ts — titles of «/learn/…» links stored with a video. A path without a page is dropped, so a
// renamed article never leaves a dead link.
import { glossaryTerm } from "@/content/learn/glossary";
import { loadPage } from "@/content/learn/registry";
import { loadStrategy } from "@/content/learn/strategy/registry";
import type { Locale } from "@/lib/seo";
import { TOOLS, TOOL_PATH, type Tool } from "./tools/term-tools";

async function titleOf(locale: Locale, href: string, toolName: (t: Tool) => string): Promise<string | undefined> {
  const tool = TOOLS.find((t) => TOOL_PATH[t] === href);
  if (tool) return toolName(tool);
  const [, , section, slug] = href.split("/");
  if (section === "strategy" && slug) return (await loadStrategy(locale, slug))?.title;
  if (section === "glossary" && slug) return glossaryTerm(slug)?.[locale];
  return section && !slug ? (await loadPage(locale, section))?.title : undefined;
}

export async function learnLinks(locale: Locale, hrefs: readonly string[], toolName: (t: Tool) => string) {
  const titles = await Promise.all(hrefs.map((h) => titleOf(locale, h, toolName)));
  return hrefs.flatMap((href, i) => (titles[i] ? [{ href, title: titles[i] }] : []));
}
