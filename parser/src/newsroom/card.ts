/* eslint-disable @typescript-eslint/no-explicit-any */
import { sliceSafe } from "./text";
export const STATUSES = [
  "draft", "found", "assigned", "written", "illustrated", "approved",
  "translated", "ready", "published", "review", "rejected",
] as const;
export type Status = (typeof STATUSES)[number];
export const FLOWS = ["web", "tg", "data"] as const;
export type Flow = (typeof FLOWS)[number];
export const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;
/**
 * TG cards: the moderator's headline decision. "title" = the card's Title (and TitleEn) is a headline chosen by meaning;
 * "none" = the post deliberately has no headline (its text is a caption). Unset (null) = not decided yet — the parser
 * fills Title with a plain-text excerpt, so Title alone never says a headline was chosen.
 */
/** A video file by its extension (TG channel media; same rule as the API's isVideoUrl). */
export const isVideoUrl = (u: string) => /\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(u);

export const HEADLINES = ["title", "none"] as const;
export type Headline = (typeof HEADLINES)[number];

/** Notion property names — one place to rename. */
export const P = {
  title: "Title", titleEn: "TitleEn", brief: "Brief", briefEn: "BriefEn", status: "Status", flow: "Flow", category: "Category",
  players: "Players", festival: "Festival", priority: "Priority", source: "Source", image: "Image",
  reviewReason: "ReviewReason", postSlug: "PostSlug", lockedBy: "LockedBy", lockedAt: "LockedAt",
  attempts: "Attempts", tgMessageId: "TgMessageId", tgChannelId: "TgChannelId", playerSlug: "PlayerSlug",
  mediaSourceSlug: "MediaSourceSlug", mediaUrls: "MediaUrls", tgDate: "TgDate",
  statusChangedAt: "StatusChangedAt", claims: "Claims", stampedStatus: "StampedStatus",
  unknownPlayers: "UnknownPlayers", headline: "Headline", tgSeries: "TgSeries",
  mediaHiddenEn: "MediaHiddenEn", hideEn: "HideEn",
} as const;

export interface Card {
  id: string;
  title: string;
  titleEn: string | null;
  /** The news in one short paragraph for the Telegram digest (newsroom/guides/tone.md «Абзац для сводки»); web/data cards. */
  brief: string | null;
  briefEn: string | null;
  status: Status;
  flow: Flow;
  category: string | null;
  players: string[];
  /** Slug of the post's main person (the PlayerSlug property; for TG — the channel's player). Only they get the post on their page. */
  mainPlayer: string | null;
  festival: string | null;
  priority: number | null;
  source: string | null;
  image: string | null;
  reviewReason: string | null;
  postSlug: string | null;
  lockedBy: string | null;
  lockedAt: string | null;
  attempts: number;
  /** When the status last changed (set by the CLI's single write path; claims never touch it). Null on cards older than the property. */
  statusChangedAt: string | null;
  /** `cards claim` count since the last status change: a card taken again and again without progress is looping. */
  claims: number;
  /** The status StatusChangedAt was stamped for; differs from `status` when someone changed the status by hand in Notion. Null on older cards. */
  stampedStatus: string | null;
  /** Names (as written in the source) of players the story mentions who are not in `players index` yet: scouts/writers
   *  record them, the data desk adds the players and clears the list (the /newsroom «players» stage runs only when some card has names). */
  unknownPlayers: string[];
  /** TG cards: the moderator's headline decision (see HEADLINES); null = not decided yet. */
  headline: Headline | null;
  /** The translator's check of the images for the English site (newsroom/guides/photos.md «Картинки на английской
   *  версии»): the card's image URLs with Russian text, hidden on /en. null = not checked ([] = checked, none hidden). */
  mediaHiddenEn: string[] | null;
  /** The post means nothing in English without its hidden images: English lists leave it out. */
  hideEn: boolean;
  /** Raw Notion status that is not in STATUSES (card is treated as "review"); null normally. */
  unknownStatus: string | null;
  /** series: TG cards of a player channel posted in a row (parser/src/telegram/series.ts) — the series id (its first
   *  message id); null = a post on its own. `nr tg merge` merges the approved cards of a series into one. */
  tg: { messageId: string | null; channelId: string | null; playerSlug: string | null; mediaSourceSlug: string | null; mediaUrls: string[]; date: string | null; series: string | null };
  createdAt: string;
  lastEditedAt: string;
}

export type CardProps = Partial<Pick<Card,
  "title" | "titleEn" | "brief" | "briefEn" | "status" | "flow" | "category" | "players" | "festival" | "priority" |
  "source" | "image" | "reviewReason" | "postSlug" | "lockedBy" | "lockedAt" | "attempts" | "mainPlayer" |
  "statusChangedAt" | "claims" | "stampedStatus" | "unknownPlayers" | "headline" | "mediaHiddenEn" | "hideEn">> & {
  /** Our own code only (validate.ts never lets an agent pass them): the TG media list and series id (tg merge). */
  tgMediaUrls?: string[];
  tgSeries?: string | null;
};

const plain = (arr: any[] | undefined) => (arr ?? []).map((t) => t.plain_text ?? t.text?.content ?? "").join("");
const textOrNull = (p: any) => {
  const s = plain(p?.rich_text).trim();
  return s ? s : null;
};

export function cardFromPage(page: any): Card {
  const props = page.properties ?? {};
  const titleProp = props[P.title] ?? Object.values(props).find((p: any) => p?.type === "title");
  let mediaUrls: string[] = [];
  try {
    const parsed = JSON.parse(plain(props[P.mediaUrls]?.rich_text) || "[]");
    if (Array.isArray(parsed)) mediaUrls = parsed;
  } catch { /* legacy garbage → no media */ }
  let mediaHiddenEn: string[] | null = null;
  try {
    const raw = plain(props[P.mediaHiddenEn]?.rich_text).trim();
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) mediaHiddenEn = parsed.filter((u): u is string => typeof u === "string");
  } catch { /* garbage → not checked */ }
  const rawStatus: string | undefined = props[P.status]?.select?.name;
  const known = rawStatus === undefined || (STATUSES as readonly string[]).includes(rawStatus);
  const tgMessageId = textOrNull(props[P.tgMessageId]);

  return {
    id: page.id,
    title: plain((titleProp as any)?.title).trim(),
    titleEn: textOrNull(props[P.titleEn]),
    brief: textOrNull(props[P.brief]),
    briefEn: textOrNull(props[P.briefEn]),
    status: known ? ((rawStatus ?? "draft") as Status) : "review",
    flow: (props[P.flow]?.select?.name ?? (tgMessageId ? "tg" : "web")) as Flow,
    category: props[P.category]?.select?.name ?? null,
    players: (props[P.players]?.multi_select ?? []).map((o: any) => o.name),
    mainPlayer: textOrNull(props[P.playerSlug]),
    festival: textOrNull(props[P.festival]),
    priority: props[P.priority]?.number ?? null,
    source: props[P.source]?.url ?? null,
    image: props[P.image]?.url ?? null,
    reviewReason: textOrNull(props[P.reviewReason]),
    postSlug: textOrNull(props[P.postSlug]),
    lockedBy: textOrNull(props[P.lockedBy]),
    lockedAt: props[P.lockedAt]?.date?.start ?? null,
    attempts: props[P.attempts]?.number ?? 0,
    statusChangedAt: props[P.statusChangedAt]?.date?.start ?? null,
    claims: props[P.claims]?.number ?? 0,
    stampedStatus: textOrNull(props[P.stampedStatus]),
    unknownPlayers: plain(props[P.unknownPlayers]?.rich_text).split("\n").map((x) => x.trim()).filter(Boolean),
    headline: (HEADLINES as readonly string[]).includes(props[P.headline]?.select?.name) ? props[P.headline].select.name : null,
    mediaHiddenEn,
    hideEn: props[P.hideEn]?.checkbox === true,
    unknownStatus: known ? null : (rawStatus as string),
    tg: {
      messageId: tgMessageId,
      channelId: textOrNull(props[P.tgChannelId]),
      playerSlug: textOrNull(props[P.playerSlug]),
      mediaSourceSlug: textOrNull(props[P.mediaSourceSlug]),
      mediaUrls,
      date: props[P.tgDate]?.date?.start ?? null,
      series: textOrNull(props[P.tgSeries]),
    },
    createdAt: page.created_time,
    lastEditedAt: page.last_edited_time,
  };
}

const rt = (s: string | null | undefined) => ({ rich_text: s ? [{ type: "text", text: { content: sliceSafe(s) } }] : [] });

export function cardPropsPatch(patch: CardProps): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (patch.title !== undefined) out[P.title] = { title: [{ type: "text", text: { content: sliceSafe(patch.title) } }] };
  if (patch.titleEn !== undefined) out[P.titleEn] = rt(patch.titleEn);
  if (patch.brief !== undefined) out[P.brief] = rt(patch.brief);
  if (patch.briefEn !== undefined) out[P.briefEn] = rt(patch.briefEn);
  if (patch.status !== undefined) out[P.status] = { select: { name: patch.status } };
  if (patch.flow !== undefined) out[P.flow] = { select: { name: patch.flow } };
  if (patch.category !== undefined) out[P.category] = { select: patch.category ? { name: patch.category } : null };
  if (patch.players !== undefined) out[P.players] = { multi_select: patch.players.map((name) => ({ name })) };
  if (patch.festival !== undefined) out[P.festival] = rt(patch.festival);
  if (patch.mainPlayer !== undefined) out[P.playerSlug] = rt(patch.mainPlayer);
  if (patch.priority !== undefined) out[P.priority] = { number: patch.priority };
  if (patch.source !== undefined) out[P.source] = { url: patch.source };
  if (patch.image !== undefined) out[P.image] = { url: patch.image };
  if (patch.reviewReason !== undefined) out[P.reviewReason] = rt(patch.reviewReason);
  if (patch.postSlug !== undefined) out[P.postSlug] = rt(patch.postSlug);
  if (patch.lockedBy !== undefined) out[P.lockedBy] = rt(patch.lockedBy);
  if (patch.lockedAt !== undefined) out[P.lockedAt] = { date: patch.lockedAt ? { start: patch.lockedAt } : null };
  if (patch.attempts !== undefined) out[P.attempts] = { number: patch.attempts };
  if (patch.statusChangedAt !== undefined) out[P.statusChangedAt] = { date: patch.statusChangedAt ? { start: patch.statusChangedAt } : null };
  if (patch.claims !== undefined) out[P.claims] = { number: patch.claims };
  if (patch.stampedStatus !== undefined) out[P.stampedStatus] = rt(patch.stampedStatus);
  if (patch.unknownPlayers !== undefined) out[P.unknownPlayers] = rt(patch.unknownPlayers.join("\n"));
  if (patch.headline !== undefined) out[P.headline] = { select: patch.headline ? { name: patch.headline } : null };
  if (patch.tgMediaUrls !== undefined) out[P.mediaUrls] = rt(JSON.stringify(patch.tgMediaUrls));
  if (patch.tgSeries !== undefined) out[P.tgSeries] = rt(patch.tgSeries);
  if (patch.mediaHiddenEn !== undefined) out[P.mediaHiddenEn] = rt(patch.mediaHiddenEn === null ? null : JSON.stringify(patch.mediaHiddenEn));
  if (patch.hideEn !== undefined) out[P.hideEn] = { checkbox: patch.hideEn };
  return out;
}

/**
 * When the card's current status began and how often it was claimed since. A status that differs from the one the CLI
 * stamped was set outside the CLI (by hand in Notion): its StatusChangedAt/Claims belong to the old status, so the
 * last edit time is the best estimate and the claims start afresh. Legacy cards (no StampedStatus) keep the old rule.
 */
export function statusClock(c: Card): { changedAt: string; claims: number; external: boolean } {
  if (c.stampedStatus !== null && c.stampedStatus !== c.status) return { changedAt: c.lastEditedAt, claims: 0, external: true };
  return { changedAt: c.statusChangedAt ?? c.createdAt, claims: c.claims, external: false };
}

const TRANSITIONS: Record<Status, Status[]> = {
  draft: ["approved", "rejected", "review", "found"],
  found: ["assigned", "rejected", "review"],
  assigned: ["written", "rejected", "review"],
  written: ["illustrated", "rejected", "review"],
  // → assigned: the translator returns a card whose writer left out the Latin spelling from the source (counted return)
  illustrated: ["translated", "rejected", "review", "assigned"],
  approved: ["translated", "rejected", "review"],
  translated: ["published", "ready", "review", "rejected", "assigned", "written", "illustrated", "approved"],
  ready: ["published", "review", "rejected", "assigned", "written", "illustrated", "approved"],
  published: ["ready", "rejected"],
  // → draft: the owner approved a TG/X post the moderator (or the parser) escalated; /review, escalation.md
  review: ["ready", "rejected", "approved", "found", "draft"],
  rejected: ["ready"],
};
const RETURN_FROM: Status[] = ["illustrated", "translated", "ready"];
const RETURN_TO: Status[] = ["assigned", "written", "illustrated", "approved"];
export const MAX_RETURNS = 2;

/** Validates a status change and applies the "max 2 returns, then rejected" rule. */
export function nextStatus(
  current: { status: Status; attempts: number },
  to: Status,
): { status: Status; attempts: number; reason?: string } {
  if (!(current.status in TRANSITIONS)) throw new Error(`unknown status ${current.status}`);
  if (current.status === to) return { status: to, attempts: current.attempts };
  if (!TRANSITIONS[current.status].includes(to)) throw new Error(`${current.status} → ${to} is not allowed`);
  if (RETURN_FROM.includes(current.status) && RETURN_TO.includes(to)) {
    if (current.attempts >= MAX_RETURNS) return { status: "rejected", attempts: current.attempts, reason: "слишком много доработок" };
    return { status: to, attempts: current.attempts + 1 };
  }
  if (to === "published") return { status: to, attempts: 0 };
  return { status: to, attempts: current.attempts };
}
