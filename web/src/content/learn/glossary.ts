// web/src/content/learn/glossary.ts — the whole glossary (255 terms, frame OPK4V8rqib) in sort order: letter by letter,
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
