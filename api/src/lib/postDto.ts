/**
 * Post shapes of the public API.
 * - Summary (feeds, festival news, player grid): excerpts instead of the full text, counters from the
 *   `likeCount`/`commentCount` columns, no viewer state — so the list is the same for everyone and cacheable.
 * - Detail (GET /posts/:slug): full text plus the viewer's `likedByMe`.
 */

import type { Prisma } from "../generated/prisma/client";
import { isThinPost } from "./sitemap";

export type Lang = "ru" | "en";
type CommentState = "VISIBLE" | "HIDDEN" | null;

/**
 * Excerpt length. Grid cards show ~5 lines (~280 chars), but the tall carousel card (540×640) fits
 * ~8 lines under a headline next to its media — 600 keeps it as full as with the whole text.
 */
export const EXCERPT_MAX = 600;

const authorSelect = { id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true } as const;

/** Who the post is from: main player or media source (cards show only this). */
const postSourceSelect = {
  player: { select: authorSelect },
  mediaSource: { select: { id: true, slug: true, name: true, avatarUrl: true } },
} as const;

/** Author blocks of the full post: plus every mentioned player. */
export const postAuthorsSelect = {
  ...postSourceSelect,
  players: { select: { player: { select: authorSelect } } },
} as const;

/**
 * Columns of the full post (GET /posts/:slug). Internal ones stay out: published (always true there),
 * festivalId/eventId, sourceUrls (newsroom provenance), notionPageId, TG ids, and playerId/mediaSourceId
 * (the `player` / `mediaSource` blocks carry them). Agents read the whole row via /agent/posts.
 */
export const postDetailSelect = {
  id: true,
  slug: true,
  category: true,
  origin: true,
  title: true,
  titleEn: true,
  untitled: true,
  text: true,
  textEn: true,
  mediaUrls: true,
  posterUrl: true,
  mediaHiddenEn: true,
  hideEn: true,
  imageCredit: true,
  likeCount: true,
  commentCount: true,
  createdAt: true,
  updatedAt: true,
  // read only to build `xUrl` (toPostDetail); never sent as is
  tgChannelId: true,
  tgMessageId: true,
  ...postAuthorsSelect,
} as const;

/** Columns a summary is built from (the text is read only to cut the excerpt). */
export const postSummarySelect = {
  id: true,
  slug: true,
  category: true,
  origin: true,
  title: true,
  titleEn: true,
  untitled: true,
  text: true,
  textEn: true,
  mediaUrls: true,
  posterUrl: true,
  mediaHiddenEn: true,
  hideEn: true,
  createdAt: true,
  likeCount: true,
  commentCount: true,
  ...postSourceSelect,
  // the series badge on a feed card
  festival: { select: { slug: true, series: true, nameEn: true, nameRu: true } },
} as const;

/** One markdown line as plain text (same rules as the web's `stripMarkdown`). */
function stripMarkdown(line: string): string {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/, "")
    .replace(/^>\s?/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/[*_`~]/g, "")
    .trim();
}

/**
 * Plain-text start of a post: markdown stripped line by line (line breaks kept — the web takes a TG post's
 * headline from its first line), at most `max` characters, cut on a word boundary with "…".
 */
export function excerpt(text: string | null | undefined, max = EXCERPT_MAX): string | null {
  const plain = (text ?? "").split("\n").map(stripMarkdown).filter(Boolean).join("\n");
  if (!plain) return null;
  if (plain.length <= max) return plain;
  const head = plain.slice(0, max + 1);
  const space = head.search(/\s\S*$/);
  const cut = space > max / 2 ? head.slice(0, space) : plain.slice(0, max);
  return `${cut.replace(/[\s,;:.\-–—]+$/, "")}…`;
}

/** Change of a post's visible-comment counter when a comment goes from `from` to `to` (null = does not exist). */
export function commentCountDelta(from: CommentState, to: CommentState): number {
  return (to === "VISIBLE" ? 1 : 0) - (from === "VISIBLE" ? 1 : 0);
}

export function parseLang(raw: unknown): Lang | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === "ru" || v === "en" ? v : undefined;
}

/** `?ids=a,b&ids=c` → unique non-empty ids, at most `max`. */
export function parseIds(raw: unknown, max: number): string[] {
  const parts = (Array.isArray(raw) ? raw : [raw])
    .filter((v): v is string => typeof v === "string")
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
  return [...new Set(parts)].slice(0, max);
}

interface PostRow {
  text: string | null;
  textEn: string | null;
  likeCount: number;
  commentCount: number;
  players?: { player: unknown }[];
}

/** List item. Without `lang` both excerpts are sent; with it only that language's (original as fallback). */
export function toPostSummary<T extends PostRow>(p: T, lang?: Lang) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { text, textEn, likeCount, commentCount, players, ...rest } = p;
  const base = { ...rest, likeCount, commentsCount: commentCount };
  if (lang) return { ...base, excerpt: excerpt(lang === "en" ? textEn || text : text) };
  return { ...base, excerpt: excerpt(text), excerptEn: excerpt(textEn) };
}

/**
 * Posts taken from X (the parser's parser/src/x/) are author posts like TG ones and travel the same way: origin TG,
 * channel id "x", message id = the post's id on X (slug tg-x-<id>). Their link back to the original.
 */
export const X_CHANNEL_ID = "x";

/**
 * The news feed («Новости» on the home page, GET /posts?from=news): our articles only (web and data). Every TG/X post
 * published as is — a player's channel, a media channel in VERBATIM mode, X — is the «Лента» strip (owner, 14.12; the
 * newsroom rule «Лента и новости», newsroom/guides/spam-rules.md). A REWRITE media channel reaches the site as an
 * article, so it stays in news. Also what «Читатель» counts (lib/quests/refs.ts). AND it with the other conditions.
 */
export const NEWS_FEED_WHERE: Prisma.PostWhereInput = { origin: { not: "TG" } };
export function xPostUrl(tgChannelId: string | null | undefined, tgMessageId: string | null | undefined): string | null {
  return tgChannelId === X_CHANNEL_ID && tgMessageId && /^\d+$/.test(tgMessageId) ? `https://x.com/i/status/${tgMessageId}` : null;
}

/** Single post (`postDetailSelect` row): full text, counters, mentioned players, the viewer's like, the X link. */
export function toPostDetail<T extends PostRow & { origin: string; mediaUrls: string[]; tgChannelId?: string | null; tgMessageId?: string | null }>(p: T, likedByMe: boolean) {
  const { commentCount, players, tgChannelId, tgMessageId, ...rest } = p;
  return {
    ...rest,
    players: (players ?? []).map((x) => x.player),
    commentsCount: commentCount,
    likedByMe,
    xUrl: xPostUrl(tgChannelId, tgMessageId),
    noindex: isThinPost(p),
  };
}
