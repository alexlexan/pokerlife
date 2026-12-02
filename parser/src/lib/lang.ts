/** Cheap RU/EN guess for TG posts: share of Cyrillic among letters. */
export function detectLang(text: string): "ru" | "en" {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return "ru";
  const cyr = letters.filter((c) => /\p{Script=Cyrillic}/u.test(c)).length;
  return cyr / letters.length >= 0.3 ? "ru" : "en";
}
