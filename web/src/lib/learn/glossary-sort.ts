// web/src/lib/learn/glossary-sort.ts — glossary order (letter by letter, ignoring spaces/hyphens/slashes) and search.
export const sortKey = (s: string) => s.toLowerCase().replace(/[\s\-/]+/g, "");
export function matches(t: { en: string; ru: string; also?: string[] }, q: string): boolean {
  const n = q.trim().toLowerCase();
  if (!n) return true;
  return [t.en, t.ru, ...(t.also ?? [])].some((x) => x.toLowerCase().includes(n));
}
