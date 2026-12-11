// web/src/lib/learn/glossary-sort.ts — glossary order (letter by letter, ignoring spaces/hyphens/slashes) and search.
export const sortKey = (s: string) => s.toLowerCase().replace(/[\s\-/]+/g, "");
/** Search form: lowercase, ё→е, no spaces/hyphens/dashes/slashes («олл ин» = «олл-ин», «3бет» = «3-бет»). */
export const searchKey = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[\s\-–—/]+/g, "");
export function matches(t: { en: string; ru: string; also?: string[] }, q: string): boolean {
  const n = searchKey(q);
  if (!n) return true;
  return [t.en, t.ru, ...(t.also ?? [])].some((x) => searchKey(x).includes(n));
}

/** The A–Z rail: «0–9» for digit headwords, then the letters. */
export const LETTERS = ["0–9", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
/** Rail letter of a headword. */
export function letterOf(en: string): string {
  const c = sortKey(en).charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "0–9";
}
/** Anchor id of a letter group on the index. */
export const letterId = (l: string) => `letter-${l === "0–9" ? "0-9" : l.toLowerCase()}`;
