// api/src/lib/slug.ts
const RU: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sch", і: "i", ї: "yi", є: "ye", ґ: "g", ў: "u", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

export function slugify(text: string): string {
  const latin = Array.from(text.toLowerCase()).map((c) => RU[c] ?? c).join("");
  return latin
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/**
 * Slug for WEB/DATA posts: title + short stable suffix from the Notion page id. The English title wins when the post
 * has one (cards are translated before publishing): one slug serves /ru and /en, and English is the site's default
 * (x-default) — a transliterated Russian URL on an English page reads as spam to English searchers.
 */
export function postSlug(title: string, notionPageId: string, titleEn?: string | null): string {
  const suffix = notionPageId.replace(/-/g, "").slice(-6);
  return `${slugify(titleEn?.trim() || title) || slugify(title) || "post"}-${suffix}`;
}
