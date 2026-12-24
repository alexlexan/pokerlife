// api/src/lib/tgNews/message.ts — a news post as a Telegram channel message. Pure.
import { createHash } from "node:crypto";
import { isVideoUrl } from "../mediaHosts";
import { absoluteUrl, escapeHtml, type Locale } from "../notify/texts";

/** Bot API limit of a message, counted after the HTML is parsed. */
export const MESSAGE_MAX = 4096;

export type NewsPost = {
  slug: string; title: string | null; titleEn: string | null; text: string | null; textEn: string | null;
  mediaUrls: string[]; mediaHiddenEn: string[]; imageCredit: string | null;
};
export type ChannelMessage = { html: string; image: string | null };

const CREDIT = { ru: "Фото", en: "Photo" } as const;

/** Whole paragraphs that fit into `max`; a first paragraph that is too long itself is cut by words. */
function fit(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 2);
  const paragraph = cut.lastIndexOf("\n\n");
  if (paragraph > 0) return `${cut.slice(0, paragraph)}\n\n…`.slice(0, max);
  const word = cut.lastIndexOf(" ");
  return `${cut.slice(0, word > 0 ? word : cut.length)}…`;
}

/** The post's page, tagged so GA4 shows visits from our channels (Telegram apps send no referrer). */
const postUrl = (slug: string, lang: Locale) =>
  `${absoluteUrl(`/posts/${slug}`, lang)}?utm_source=telegram&utm_medium=social&utm_campaign=news_${lang}`;

/** Null when the post has no title or text in this language (yet). */
export function newsMessage(p: NewsPost, lang: Locale): ChannelMessage | null {
  const title = (lang === "en" ? p.titleEn : p.title)?.trim();
  const text = (lang === "en" ? p.textEn : p.text)?.trim();
  if (!title || !text) return null;
  const image = p.mediaUrls.find((u) => !isVideoUrl(u) && !(lang === "en" && p.mediaHiddenEn.includes(u))) ?? null;
  const credit = image && p.imageCredit?.trim() ? `${CREDIT[lang]}: ${p.imageCredit.trim()}\n` : "";
  const link = "PokerLoop";
  const body = fit(text, MESSAGE_MAX - title.length - credit.length - link.length - 4);
  return {
    html: `<b>${escapeHtml(title)}</b>\n\n${escapeHtml(body)}\n\n${escapeHtml(credit)}<a href="${escapeHtml(postUrl(p.slug, lang))}">${link}</a>`,
    image,
  };
}

export const messageHash = (m: ChannelMessage): string => createHash("sha256").update(JSON.stringify([m.html, m.image])).digest("hex");
