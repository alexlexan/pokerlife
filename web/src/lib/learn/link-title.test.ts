import { expect, it } from "vitest";
import { GLOSSARY } from "@/content/learn/glossary";
import { loadPage } from "@/content/learn/registry";
import { loadStrategy } from "@/content/learn/strategy/registry";
import { learnLinks } from "./link-title";

it("titles articles, rules, terms and tools; drops what does not exist", async () => {
  const term = GLOSSARY[0];
  const links = await learnLinks("ru", ["/learn/strategy/positions", "/learn/omaha", `/learn/glossary/${term.slug}`, "/learn/tools/icm", "/learn/nope", "/learn/strategy/nope"], (tool) => `T:${tool}`);
  expect(links).toEqual([
    { href: "/learn/strategy/positions", title: (await loadStrategy("ru", "positions"))!.title },
    { href: "/learn/omaha", title: (await loadPage("ru", "omaha"))!.title },
    { href: `/learn/glossary/${term.slug}`, title: term.ru },
    { href: "/learn/tools/icm", title: "T:icm" },
  ]);
});
