import type { Post } from "@/types/api";
import { localName } from "@/lib/derive";

/** Text fields of a full post (`text`) or of a list summary (`excerpt`). */
type PostTexts = {
  text?: string | null;
  textEn?: string | null;
  excerpt?: string | null;
  excerptEn?: string | null;
};

const stripMarkdown = (line: string): string => {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/, "")
    .replace(/^>\s?/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/[*_`~]/g, "")
    .trim();
};

export const isVideoUrl = (url: string) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);

/**
 * Post body in the page locale: the English translation on /en when there is one, else the original.
 * A list summary has only excerpts (already in the requested language when the list was fetched with `?lang`).
 */
export const postText = (post: PostTexts, locale: string): string | null => {
  if (post.text !== undefined) return (locale === "en" && post.textEn) || post.text;
  return (locale === "en" && post.excerptEn) || post.excerpt || null;
};

/** Avatar of our own posts (articles, and any post with no player or media source): the PokerLife logo. */
export const SITE_AVATAR = "/icons/icon-192.png";

type SourcePost = Pick<Post, "origin" | "player" | "mediaSource">;

/**
 * Who wrote the post. Only a TG post has an outside author: the player's own channel, else a media channel.
 * Our articles (WEB, DATA) are PokerLife's even when `player` is set — there it is the player the story is about.
 */
const postAuthor = (post: SourcePost) =>
  post.origin !== "TG" ? null : post.player ? { player: post.player } : post.mediaSource ? { media: post.mediaSource } : null;

/** Who the post is from, as an image: the player's photo, else the media source's avatar, else our logo. */
export const postSourceAvatar = (post: SourcePost): string | null => {
  const author = postAuthor(post);
  if (author?.player) return author.player.photoUrl ?? null;
  if (author?.media) return author.media.avatarUrl ?? null;
  return SITE_AVATAR;
};

/** Who the post is from: the player (Russian name on ru), else the media source, else the site. */
export const postSourceName = (post: SourcePost, locale: string): string => {
  const author = postAuthor(post);
  if (author?.player) return localName(author.player, locale);
  return author?.media?.name ?? "PokerLife";
};

/** A first line longer than this is treated as a paragraph, not a headline. */
const TITLE_MAX = 90;

/**
 * Legacy headline of an undecided TG post (no title, `untitled` false — published before the moderator chose one):
 * the first line, only when it is short (≤ 90 chars) AND more text follows. Otherwise the post has no headline.
 */
export const postTitleAndExcerpt = (text: string | null): { title: string; excerpt: string } => {
  const lines = (text ?? "").split("\n").map(stripMarkdown).filter(Boolean);
  const first = lines[0] ?? "";
  if (lines.length >= 2 && first.length <= TITLE_MAX) return { title: first, excerpt: lines.slice(1).join(" ") };
  return { title: "", excerpt: lines.join(" ") };
};

type HeadlinePost = PostTexts & Partial<Pick<Post, "title" | "titleEn" | "untitled">>;

/**
 * Headline, card excerpt and full body for a post. `title: ""` = no headline: the text is a caption.
 * - an explicit title (WEB/DATA always; TG when the moderator chose one): headline + the WHOLE text as body;
 * - TG `untitled`: the moderator chose no headline;
 * - TG undecided (legacy): `postTitleAndExcerpt` — a short first line followed by more text is the headline.
 */
export const postHeadline = (post: HeadlinePost, locale: string): { title: string; excerpt: string; body: string } => {
  const text = postText(post, locale) ?? "";
  const whole = () => text.split("\n").map(stripMarkdown).filter(Boolean).join(" ");
  const explicit = (locale === "en" && post.titleEn) || post.title;
  if (explicit) return { title: explicit, excerpt: whole(), body: text.trim() };
  if (post.untitled) return { title: "", excerpt: whole(), body: text.trim() };
  const { title, excerpt } = postTitleAndExcerpt(text);
  if (!title) return { title: "", excerpt, body: text.trim() };
  const lines = text.split("\n");
  const first = lines.findIndex((l) => l.trim() !== "");
  return { title, excerpt, body: lines.slice(first + 1).join("\n").trim() };
};

/**
 * Title and excerpt of a post's card in a feed, strip or grid. A TG post (a channel's or one taken from X) reads like
 * the original: no headline, the whole text as the excerpt; its headline is kept for the page title and SEO only
 * (`postSeoTitle`). WEB/DATA cards: headline + excerpt, as `postHeadline`.
 */
export const postCardText = (post: HeadlinePost & Partial<Pick<Post, "origin">>, locale: string): { title: string; excerpt: string } => {
  if (post.origin !== "TG") {
    const { title, excerpt } = postHeadline(post, locale);
    return { title, excerpt };
  }
  const text = postText(post, locale) ?? "";
  return { title: "", excerpt: text.split("\n").map(stripMarkdown).filter(Boolean).join(" ") };
};

/** Length of the text part of an untitled post's page title. */
const SEO_SNIPPET = 60;

/**
 * <title>/og:title of a post: its headline, or for a post without one «<author>: <first ~60 chars of the text>».
 */
export const postSeoTitle = (post: HeadlinePost, source: string, locale: string): string => {
  const { title, excerpt } = postHeadline(post, locale);
  if (title) return title;
  if (!excerpt) return source;
  const snippet = excerpt.length <= SEO_SNIPPET
    ? excerpt
    : `${excerpt.slice(0, SEO_SNIPPET + 1).replace(/\s+\S*$/, "").replace(/[\s,;:.\-–—]+$/, "") || excerpt.slice(0, SEO_SNIPPET)}…`;
  return `${source}: ${snippet}`;
};

const CREDIT_LABEL = /^\s*(фото|photo|иллюстрация|illustration)\s*[:—–-]\s*/i;

/**
 * A post's image credit as data: the source and whether it is a photo or a generated illustration. Credits are
 * stored as the bare source («Triton Poker»); older ones carry a Russian/English label («Фото: Triton Poker»),
 * which is stripped so the page prints the label in its own language. `null` = nothing to show.
 */
export const parseCredit = (credit: string | null | undefined): { kind: "photo" | "illustration"; source: string } | null => {
  if (!credit) return null;
  const m = credit.match(CREDIT_LABEL);
  const source = (m ? credit.slice(m[0].length) : credit).trim();
  if (!source) return null;
  const kind = m && /^(иллюстрация|illustration)$/i.test(m[1]) ? "illustration" : "photo";
  return { kind, source };
};
