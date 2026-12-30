// api/src/lib/streams.ts — stream registry helpers
import { slugify } from "./slug";
import { chooseFreeSlug } from "./agentPlayers";
import { oneOf, parseFields } from "./fields";
import type { Prisma } from "../generated/prisma/client";
import { channelKey, parseChannelUrl, playerChannel, type ParsedChannel, type StreamPlatform } from "./channelUrl";

export * from "./channelUrl";

/** URL slug: `<platform>-<name>`, latin. */
export function streamSlug(platform: StreamPlatform, name: string): string {
  return slugify(`${platform.toLowerCase()} ${name}`);
}

export interface RegistryRow {
  platform: StreamPlatform;
  channelId: string;
  handle: string | null;
  kind: "PLAYER" | "TOURNAMENT" | "STREAMER";
  active: boolean;
}

export type PlayerStreamOp =
  | { op: "upsert"; platform: StreamPlatform; channelId: string; handle?: string }
  | { op: "deactivate"; platform: StreamPlatform; channelId: string }
  /** the channel is tracked as a tournament/streamer row the operator switched off: left alone */
  | { op: "skip"; platform: StreamPlatform; channelId: string };

/** The operator switched off a tournament/streamer channel: a player's profile must not revive or claim it. */
const operatorOff = (r: Pick<RegistryRow, "kind" | "active">) => !r.active && r.kind !== "PLAYER";

/**
 * Of the registry rows matching one wanted channel (same key, or a YouTube row with the same handle),
 * the one to reuse: a resolved UC… row over a `handle:` row, then an active one.
 */
export function pickRegistryMatch<T extends Pick<RegistryRow, "channelId" | "active">>(rows: T[]): T | null {
  const rank = (r: T) => (r.channelId.startsWith("handle:") ? 2 : 0) + (r.active ? 0 : 1);
  return [...rows].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/**
 * Mirror a player's Twitch/YouTube fields into the registry. `existing` = streams linked to this player;
 * `matches` = per platform, the registry row (any owner) already tracking the wanted channel (see pickRegistryMatch).
 * Upsert the wanted channel per platform (reusing the matched row, so a resolved YouTube channel is never added
 * again as a `handle:` row); deactivate this player's other active PLAYER streams on that platform.
 * Tournament/streamer rows are never deactivated, and one the operator switched off is skipped.
 */
export function playerStreamOps(
  player: { twitchChannel: string | null; youtubeChannel: string | null },
  existing: RegistryRow[],
  matches: Partial<Record<StreamPlatform, RegistryRow | null>> = {},
): PlayerStreamOp[] {
  const ops: PlayerStreamOp[] = [];
  const wanted: [StreamPlatform, string | null][] = [["TWITCH", player.twitchChannel], ["YOUTUBE", player.youtubeChannel]];
  for (const [platform, value] of wanted) {
    const ch = playerChannel(platform, value);
    let keepId: string | null = null;
    if (ch) {
      const handle = "handle" in ch ? ch.handle : undefined;
      const h = handle?.toLowerCase();
      const match = matches[platform]
        ?? (h ? existing.find((e) => e.platform === platform && e.handle?.toLowerCase() === h && !e.channelId.startsWith("handle:")) : undefined);
      keepId = match?.channelId ?? channelKey(ch);
      if (match && operatorOff(match)) ops.push({ op: "skip", platform, channelId: keepId });
      else ops.push({ op: "upsert", platform, channelId: keepId, ...(handle && { handle }) });
    }
    for (const e of existing) {
      if (e.platform === platform && e.kind === "PLAYER" && e.active && e.channelId !== keepId) {
        ops.push({ op: "deactivate", platform, channelId: e.channelId });
      }
    }
  }
  return ops;
}

/** A free stream slug for `<platform>-<name>`. */
export async function freeStreamSlug(db: Prisma.TransactionClient, platform: StreamPlatform, name: string): Promise<string> {
  const wanted = streamSlug(platform, name) || streamSlug(platform, "channel");
  const similar = await db.stream.findMany({ where: { slug: { startsWith: wanted } }, select: { slug: true } });
  return chooseFreeSlug(wanted, new Set(similar.map((x) => x.slug)));
}

const REGISTRY_SELECT = { platform: true, channelId: true, handle: true, kind: true, active: true } as const;

/** Apply `playerStreamOps` for one player (call inside the transaction that wrote the player). */
export async function syncPlayerStreams(
  tx: Prisma.TransactionClient,
  player: { id: string; slug: string; nameEn: string; twitchChannel: string | null; youtubeChannel: string | null },
): Promise<PlayerStreamOp[]> {
  const existing = await tx.stream.findMany({ where: { playerId: player.id }, select: REGISTRY_SELECT });
  // the wanted channel may already be tracked under any owner: by key, or (YouTube) by its handle, case-insensitive
  const matches: Partial<Record<StreamPlatform, RegistryRow | null>> = {};
  const wanted = [["TWITCH", player.twitchChannel], ["YOUTUBE", player.youtubeChannel]] as const;
  for (const [platform, value] of wanted) {
    const ch = playerChannel(platform, value);
    if (!ch) continue;
    const rows = await tx.stream.findMany({
      where: {
        platform,
        OR: [{ channelId: channelKey(ch) }, ...("handle" in ch ? [{ handle: { equals: ch.handle, mode: "insensitive" as const } }] : [])],
      },
      select: REGISTRY_SELECT,
    });
    matches[platform] = pickRegistryMatch(rows);
  }
  const ops = playerStreamOps(player, existing, matches);
  for (const op of ops) {
    if (op.op === "skip") continue;
    const key = { channelId_platform: { channelId: op.channelId, platform: op.platform } };
    if (op.op === "deactivate") {
      await tx.stream.update({ where: key, data: { active: false, isLive: false, videoId: null, viewerCount: null, startedAt: null } });
      continue;
    }
    const found = await tx.stream.findUnique({ where: key, select: { kind: true, active: true, playerId: true } });
    if (found) {
      if (operatorOff(found)) continue;
      // a tournament/streamer row keeps the player it is already linked to
      const claim = found.kind === "PLAYER" || !found.playerId;
      await tx.stream.update({ where: key, data: { active: true, ...(claim && { playerId: player.id }), ...(op.handle && { handle: op.handle }) } });
      continue;
    }
    const name = op.handle ?? (op.platform === "TWITCH" ? op.channelId : player.slug);
    await tx.stream.create({
      data: {
        slug: await freeStreamSlug(tx, op.platform, name),
        kind: "PLAYER",
        platform: op.platform,
        channelId: op.channelId,
        handle: op.handle ?? null,
        channelName: op.handle ?? (op.platform === "TWITCH" ? op.channelId : player.nameEn),
        playerId: player.id,
      },
    });
  }
  return ops;
}

export interface HandleMergeRow {
  kind: "PLAYER" | "TOURNAMENT" | "STREAMER";
  active: boolean;
  playerId: string | null;
  festivalId: string | null;
  lang: string | null;
  avatarUrl: string | null;
}

/**
 * A `handle:` row resolved to a UC… channel that another row (`kept`) already tracks: the fields to write on
 * `kept` before the handle row is deleted. Links/lang/avatar: kept's own non-null values win, gaps are filled from
 * the handle row. An inactive kept row takes the handle row's kind and comes back on — unless the operator
 * switched off a tournament/streamer row and the handle row only mirrors a player's profile.
 */
export function mergeHandleRow(kept: HandleMergeRow, handleRow: HandleMergeRow, handle: string) {
  const revive = !kept.active && handleRow.active && !(operatorOff(kept) && handleRow.kind === "PLAYER");
  return {
    handle,
    playerId: kept.playerId ?? handleRow.playerId,
    festivalId: kept.festivalId ?? handleRow.festivalId,
    lang: kept.lang ?? handleRow.lang,
    avatarUrl: kept.avatarUrl ?? handleRow.avatarUrl,
    kind: revive ? handleRow.kind : kept.kind,
    active: kept.active || revive,
  };
}

const MERGE_SELECT = { kind: true, active: true, playerId: true, festivalId: true, lang: true, avatarUrl: true } as const;

/** Fold the `handle:` row `handleRowId` into the row `keptId` that tracks the same channel by UC… id, then delete it. */
export async function absorbHandleRow(tx: Prisma.TransactionClient, handleRowId: string, keptId: string, handle: string): Promise<void> {
  const [kept, h] = await Promise.all([
    tx.stream.findUniqueOrThrow({ where: { id: keptId }, select: MERGE_SELECT }),
    tx.stream.findUniqueOrThrow({ where: { id: handleRowId }, select: MERGE_SELECT }),
  ]);
  await tx.stream.update({ where: { id: keptId }, data: mergeHandleRow(kept, h, handle) });
  await tx.stream.delete({ where: { id: handleRowId } });
}

// ─── Liveness bookkeeping ───────────────────────────────────────────────────

/** A live flag older than this is not trusted (the checker runs every 3 min; a failing platform stops refreshing it). */
export const STALE_LIVE_MS = 10 * 60_000;

/** Live, but not confirmed by the checker within STALE_LIVE_MS. */
export function isStaleLive(s: { isLive: boolean; lastChecked: Date | null }, now: Date): boolean {
  return s.isLive && (!s.lastChecked || now.getTime() - s.lastChecked.getTime() > STALE_LIVE_MS);
}

/** Public view of a row: a stale live flag reads as offline (same fields the checker clears). */
export function withFreshLive<T extends { isLive: boolean; lastChecked: Date | null; videoId: string | null; viewerCount: number | null; startedAt: Date | null }>(
  s: T,
  now: Date,
): T {
  return isStaleLive(s, now) ? { ...s, isLive: false, videoId: null, viewerCount: null, startedAt: null } : s;
}

/** An unresolved YouTube @handle is looked up again only after this long (1 quota unit per try). */
export const HANDLE_RETRY_MS = 24 * 3600_000;

/** Should the checker try to resolve this `handle:` row now? `lastChecked` on such a row = the last miss. */
export function handleDue(r: { channelId: string; handle: string | null; lastChecked: Date | null }, now: Date): boolean {
  if (!r.channelId.startsWith("handle:") || !r.handle) return false;
  return !r.lastChecked || now.getTime() - r.lastChecked.getTime() >= HANDLE_RETRY_MS;
}

/** Operator note for `streams list`: a YouTube @handle the checker could not find. */
export function streamNote(r: { channelId: string; handle: string | null; lastChecked: Date | null }): string | null {
  if (!r.channelId.startsWith("handle:") || !r.lastChecked) return null;
  return `handle not found: YouTube has no @${r.handle ?? r.channelId.slice(7)} (last try ${r.lastChecked.toISOString()}, retried every 24 h) — fix the link or remove the stream`;
}

export const STREAM_KINDS = ["PLAYER", "TOURNAMENT", "STREAMER"] as const;
export type StreamKindName = (typeof STREAM_KINDS)[number];

export interface StreamBody {
  /** create only */
  channel?: ParsedChannel;
  data: { kind?: StreamKindName; lang?: string | null; channelName?: string; avatarUrl?: string | null; active?: boolean };
  /** undefined = leave as is, null = unlink */
  playerSlug?: string | null;
  festivalSlug?: string | null;
}

/** Agent API body for `POST /agent/streams` (create) and `PATCH /agent/streams/:slug` (update). */
export function parseStreamBody(body: Record<string, unknown>, mode: "create" | "update"): StreamBody | { error: string } {
  const f = parseFields(body, {
    kind: oneOf(STREAM_KINDS), lang: "string", displayName: "string", avatarUrl: "mediaUrl",
    playerSlug: "string", festivalSlug: "string", active: "bool",
  }, ["kind", "displayName", "active"]);
  if ("error" in f) return f;
  const d = f.data as { kind?: StreamKindName; lang?: string | null; displayName?: string; avatarUrl?: string | null; playerSlug?: string | null; festivalSlug?: string | null; active?: boolean };

  const out: StreamBody = { data: {} };
  if (mode === "create") {
    if (typeof body.url !== "string" || !body.url.trim()) return { error: "url is required" };
    try {
      out.channel = parseChannelUrl(body.url);
    } catch (e) {
      return { error: (e as Error).message };
    }
    if (!d.kind) return { error: "kind is required" };
    if (d.kind === "PLAYER" && !d.playerSlug) return { error: "kind PLAYER needs playerSlug" };
  } else if (body.url !== undefined) {
    return { error: "url cannot be changed: add the channel anew" };
  }

  if (d.kind) out.data.kind = d.kind;
  if (d.lang !== undefined) {
    if (d.lang !== null && !/^[a-z]{2}$/i.test(d.lang)) return { error: "lang must be a 2-letter language code" };
    out.data.lang = d.lang?.toLowerCase() ?? null;
  }
  if (d.displayName !== undefined) {
    if (!d.displayName.trim()) return { error: "displayName cannot be empty" };
    out.data.channelName = d.displayName.trim();
  }
  if (d.avatarUrl !== undefined) out.data.avatarUrl = d.avatarUrl;
  if (d.active !== undefined) out.data.active = d.active;
  if (d.playerSlug !== undefined) out.playerSlug = d.playerSlug;
  if (d.festivalSlug !== undefined) out.festivalSlug = d.festivalSlug;
  return out;
}

// ─── Public API ─────────────────────────────────────────────────────────────

const KIND_ORDER: Record<StreamKindName, number> = { TOURNAMENT: 0, PLAYER: 1, STREAMER: 2 };

/** List order: live first, then TOURNAMENT > PLAYER > STREAMER, then viewers desc, then name. */
export function compareStreams(
  a: { isLive: boolean; kind: StreamKindName; viewerCount: number | null; channelName: string },
  b: { isLive: boolean; kind: StreamKindName; viewerCount: number | null; channelName: string },
): number {
  return Number(b.isLive) - Number(a.isLive)
    || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
    || (b.viewerCount ?? -1) - (a.viewerCount ?? -1)
    || a.channelName.localeCompare(b.channelName);
}

/** `?live=true|false`; anything else = no filter. */
export function parseLiveFilter(raw: unknown): boolean | undefined {
  return raw === "true" ? true : raw === "false" ? false : undefined;
}

/** What the stream page's sidebar is about: the series if linked, else the player. */
export function relatedTarget(s: { festivalId: string | null; playerId: string | null }): { festivalId: string } | { playerId: string } | null {
  if (s.festivalId) return { festivalId: s.festivalId };
  if (s.playerId) return { playerId: s.playerId };
  return null;
}

/** Other live streams, in list order; all of them: the site puts its language first and cuts the list. */
export function alsoLive<T extends { slug: string; isLive: boolean }>(sorted: T[], slug: string): T[] {
  return sorted.filter((s) => s.isLive && s.slug !== slug);
}

/** Columns of a public stream (list item / page). */
export const publicStreamSelect = {
  slug: true, kind: true, platform: true, channelId: true, handle: true, channelName: true, avatarUrl: true, lang: true,
  isLive: true, title: true, viewerCount: true, thumbnailUrl: true, videoId: true, startedAt: true, lastChecked: true,
  player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true, flagEmoji: true } },
  festival: { select: { slug: true, nameEn: true, nameRu: true, coverUrl: true } },
} as const;

/** A public list item / page: stale live flag cleared, `lastChecked` not exposed. */
export function toPublicStream<T extends { isLive: boolean; lastChecked: Date | null; videoId: string | null; viewerCount: number | null; startedAt: Date | null }>(
  row: T,
  now: Date,
): Omit<T, "lastChecked"> {
  const { lastChecked: _lastChecked, ...rest } = withFreshLive(row, now);
  return rest;
}
