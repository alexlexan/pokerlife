// api/src/lib/tgNews/digest.ts — several news posts as one Telegram message. Pure.
import { isVideoUrl } from "../mediaHosts";
import { absoluteUrl, escapeHtml, type Locale } from "../notify/texts";
import { MESSAGE_MAX, type ChannelMessage, type NewsPost } from "./message";
import type { DigestPart } from "./slots";

export type DigestPost = NewsPost & { id: string; brief: string | null; briefEn: string | null; priority: number | null; insertedAt: Date };

/** News with a paragraph; the rest are title links. */
export const FULL_ITEMS = 6;

const TEXT = {
  ru: { morning: "Покер к утру: главное", evening: "Покер за день: главное", read: "Читать →", more: "Ещё" },
  en: { morning: "Poker this morning: top stories", evening: "Poker today: top stories", read: "Read →", more: "More" },
} as const;

const titleOf = (p: DigestPost, lang: Locale) => (lang === "en" ? p.titleEn : p.title)?.trim() ?? "";
const briefOf = (p: DigestPost, lang: Locale) => (lang === "en" ? p.briefEn : p.brief)?.trim() ?? "";

/** The post exists in this language (EN waits for the translation). */
export const isReady = (p: DigestPost, lang: Locale): boolean => !!titleOf(p, lang) && !!(lang === "en" ? p.textEn : p.text)?.trim();

/** Most important first (1–5, none last), then the older. */
export function orderNews<T extends DigestPost>(posts: T[]): T[] {
  return [...posts].sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || a.insertedAt.getTime() - b.insertedAt.getTime());
}

/** What Telegram counts: the text after the HTML is parsed. */
export const visibleLength = (html: string): number => html.replace(/<[^>]+>/g, "").replace(/&(lt|gt|amp|quot);/g, "x").length;

function render(posts: DigestPost[], lang: Locale, part: DigestPart, briefs: number): string {
  const t = TEXT[lang];
  const link = (p: DigestPost, label: string) => `<a href="${escapeHtml(absoluteUrl(`/posts/${p.slug}`, lang))}">${escapeHtml(label)}</a>`;
  const blocks = [`<b>${t[part]}</b>`];
  posts.slice(0, FULL_ITEMS).forEach((p, i) => {
    const brief = i < briefs ? briefOf(p, lang) : "";
    blocks.push(`<b>${escapeHtml(titleOf(p, lang))}</b>\n${brief ? `${escapeHtml(brief)} ` : ""}${link(p, t.read)}`);
  });
  const rest = posts.slice(FULL_ITEMS);
  if (rest.length) blocks.push([`<b>${t.more}</b>`, ...rest.map((p) => `• ${link(p, titleOf(p, lang))}`)].join("\n"));
  return blocks.join("\n\n");
}

/** `posts` in the order to show. `used` — how many of them fitted (from the start). Null = no news. */
export function digestMessage(posts: DigestPost[], lang: Locale, part: DigestPart): (ChannelMessage & { used: number }) | null {
  let used = posts.length;
  let briefs = Math.min(FULL_ITEMS, used);
  let html = render(posts, lang, part, briefs);
  while (visibleLength(html) > MESSAGE_MAX && (briefs > 0 || used > 1)) {
    if (briefs > 0) briefs--;
    else used--;
    html = render(posts.slice(0, used), lang, part, briefs);
  }
  if (!used) return null;
  const image = posts.slice(0, used).flatMap((p) => p.mediaUrls.filter((u) => !isVideoUrl(u) && !(lang === "en" && p.mediaHiddenEn.includes(u))))[0] ?? null;
  return { html, image, used };
}
