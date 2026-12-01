/* eslint-disable @typescript-eslint/no-explicit-any */
export const STATUSES = [
  "draft", "found", "assigned", "written", "illustrated", "approved",
  "translated", "ready", "published", "review", "rejected",
] as const;
export type Status = (typeof STATUSES)[number];
export const FLOWS = ["web", "tg", "data"] as const;
export type Flow = (typeof FLOWS)[number];
export const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;

/** Notion property names — one place to rename. */
export const P = {
  title: "Title", titleEn: "TitleEn", status: "Status", flow: "Flow", category: "Category",
  players: "Players", festival: "Festival", priority: "Priority", source: "Source", image: "Image",
  reviewReason: "ReviewReason", postSlug: "PostSlug", lockedBy: "LockedBy", lockedAt: "LockedAt",
  attempts: "Attempts", tgMessageId: "TgMessageId", tgChannelId: "TgChannelId", playerSlug: "PlayerSlug",
  mediaSourceSlug: "MediaSourceSlug", mediaUrls: "MediaUrls", tgDate: "TgDate",
} as const;

export interface Card {
  id: string;
  title: string;
  titleEn: string | null;
  status: Status;
  flow: Flow;
  category: string | null;
  players: string[];
  festival: string | null;
  priority: number | null;
  source: string | null;
  image: string | null;
  reviewReason: string | null;
  postSlug: string | null;
  lockedBy: string | null;
  lockedAt: string | null;
  attempts: number;
  tg: { messageId: string | null; channelId: string | null; playerSlug: string | null; mediaSourceSlug: string | null; mediaUrls: string[]; date: string | null };
  createdAt: string;
  lastEditedAt: string;
}

export type CardProps = Partial<Pick<Card,
  "title" | "titleEn" | "status" | "flow" | "category" | "players" | "festival" | "priority" |
  "source" | "image" | "reviewReason" | "postSlug" | "lockedBy" | "lockedAt" | "attempts">>;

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
  const tgMessageId = textOrNull(props[P.tgMessageId]);

  return {
    id: page.id,
    title: plain((titleProp as any)?.title).trim(),
    titleEn: textOrNull(props[P.titleEn]),
    status: (props[P.status]?.select?.name ?? "draft") as Status,
    flow: (props[P.flow]?.select?.name ?? (tgMessageId ? "tg" : "web")) as Flow,
    category: props[P.category]?.select?.name ?? null,
    players: (props[P.players]?.multi_select ?? []).map((o: any) => o.name),
    festival: textOrNull(props[P.festival]),
    priority: props[P.priority]?.number ?? null,
    source: props[P.source]?.url ?? null,
    image: props[P.image]?.url ?? null,
    reviewReason: textOrNull(props[P.reviewReason]),
    postSlug: textOrNull(props[P.postSlug]),
    lockedBy: textOrNull(props[P.lockedBy]),
    lockedAt: props[P.lockedAt]?.date?.start ?? null,
    attempts: props[P.attempts]?.number ?? 0,
    tg: {
      messageId: tgMessageId,
      channelId: textOrNull(props[P.tgChannelId]),
      playerSlug: textOrNull(props[P.playerSlug]),
      mediaSourceSlug: textOrNull(props[P.mediaSourceSlug]),
      mediaUrls,
      date: props[P.tgDate]?.date?.start ?? null,
    },
    createdAt: page.created_time,
    lastEditedAt: page.last_edited_time,
  };
}

const rt = (s: string | null | undefined) => ({ rich_text: s ? [{ type: "text", text: { content: s.slice(0, 2000) } }] : [] });

export function cardPropsPatch(patch: CardProps): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (patch.title !== undefined) out[P.title] = { title: [{ type: "text", text: { content: patch.title.slice(0, 2000) } }] };
  if (patch.titleEn !== undefined) out[P.titleEn] = rt(patch.titleEn);
  if (patch.status !== undefined) out[P.status] = { select: { name: patch.status } };
  if (patch.flow !== undefined) out[P.flow] = { select: { name: patch.flow } };
  if (patch.category !== undefined) out[P.category] = { select: patch.category ? { name: patch.category } : null };
  if (patch.players !== undefined) out[P.players] = { multi_select: patch.players.map((name) => ({ name })) };
  if (patch.festival !== undefined) out[P.festival] = rt(patch.festival);
  if (patch.priority !== undefined) out[P.priority] = { number: patch.priority };
  if (patch.source !== undefined) out[P.source] = { url: patch.source };
  if (patch.image !== undefined) out[P.image] = { url: patch.image };
  if (patch.reviewReason !== undefined) out[P.reviewReason] = rt(patch.reviewReason);
  if (patch.postSlug !== undefined) out[P.postSlug] = rt(patch.postSlug);
  if (patch.lockedBy !== undefined) out[P.lockedBy] = rt(patch.lockedBy);
  if (patch.lockedAt !== undefined) out[P.lockedAt] = { date: patch.lockedAt ? { start: patch.lockedAt } : null };
  if (patch.attempts !== undefined) out[P.attempts] = { number: patch.attempts };
  return out;
}

const TRANSITIONS: Record<Status, Status[]> = {
  draft: ["approved", "rejected", "review", "found"],
  found: ["assigned", "rejected"],
  assigned: ["written", "rejected"],
  written: ["illustrated", "rejected"],
  illustrated: ["translated", "rejected"],
  approved: ["translated", "rejected", "review"],
  translated: ["published", "review", "rejected", "assigned", "written", "illustrated", "approved"],
  ready: ["published", "review", "rejected", "assigned", "written", "illustrated", "approved"],
  published: ["ready", "rejected"],
  review: ["ready", "rejected"],
  rejected: ["ready"],
};
const RETURN_FROM: Status[] = ["translated", "ready"];
const RETURN_TO: Status[] = ["assigned", "written", "illustrated", "approved"];
export const MAX_RETURNS = 2;

/** Validates a status change and applies the "max 2 returns, then rejected" rule. */
export function nextStatus(
  current: { status: Status; attempts: number },
  to: Status,
): { status: Status; attempts: number; reason?: string } {
  if (current.status === to) return { status: to, attempts: current.attempts };
  if (!TRANSITIONS[current.status].includes(to)) throw new Error(`${current.status} → ${to} is not allowed`);
  if (RETURN_FROM.includes(current.status) && RETURN_TO.includes(to)) {
    if (current.attempts >= MAX_RETURNS) return { status: "rejected", attempts: current.attempts, reason: "слишком много доработок" };
    return { status: to, attempts: current.attempts + 1 };
  }
  return { status: to, attempts: current.attempts };
}
