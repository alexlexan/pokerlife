// web/src/content/learn/glossary.ts — the whole glossary (284 terms; the first 255 from frame OPK4V8rqib) in sort order: letter by letter,
// ignoring spaces, hyphens and slashes (digit headwords first). The data lives in the two halves.
import { sortKey } from "@/lib/learn/glossary-sort";
import { GLOSSARY_A_K } from "./glossary-a-k";
import { GLOSSARY_L_Z } from "./glossary-l-z";
import type { GlossaryTerm } from "./types";

export const GLOSSARY: readonly GlossaryTerm[] = [...GLOSSARY_A_K, ...GLOSSARY_L_Z].sort((a, b) =>
  sortKey(a.en).localeCompare(sortKey(b.en)),
);

const BY_SLUG = new Map(GLOSSARY.map((t) => [t.slug, t]));
export const glossaryTerm = (slug: string) => BY_SLUG.get(slug);

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[\s\-–]+/g, " ").trim();
/** A term by a display name (hub chips «Олл-ин», «Cash game»): the headword, a Russian name or a synonym; a short form
 *  («Кэш») matches the first word of a name («кэш-игра»). */
export function findTerm(name: string): GlossaryTerm | undefined {
  const n = norm(name);
  const names = (t: GlossaryTerm) => [t.en, ...t.ru.split(/,\s*/), ...(t.also ?? [])].map(norm);
  return GLOSSARY.find((t) => names(t).includes(n)) ?? GLOSSARY.find((t) => names(t).some((x) => x.startsWith(`${n} `)));
}

/** Last edit of the glossary content: the sitemap's lastmod for the index and every term. Bump it with the content. */
export const GLOSSARY_UPDATED = "2026-12-11";

/** «Чаще всего ищут» on the index (fixed list from the frame). */
export const GLOSSARY_POPULAR = ["nuts", "bubble", "kicker", "3-bet", "re-entry"] as const;

/** «Термин дня»: one term per UTC day, the same for everyone. */
export function termOfDay(date: Date): GlossaryTerm {
  const day = Math.floor(date.getTime() / 86_400_000);
  return GLOSSARY[day % GLOSSARY.length];
}
