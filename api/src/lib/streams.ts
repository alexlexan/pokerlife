// api/src/lib/streams.ts — stream registry helpers
import { slugify } from "./slug";
import { chooseFreeSlug } from "./agentPlayers";
import { oneOf, parseFields } from "./fields";
import type { Prisma } from "../generated/prisma/client";

export type StreamPlatform = "TWITCH" | "YOUTUBE";

export type ParsedChannel =
  | { platform: "TWITCH"; channelId: string }
  | { platform: "YOUTUBE"; channelId: string }
  | { platform: "YOUTUBE"; handle: string };

const TWITCH_LOGIN = /^[a-z0-9_]{3,25}$/i;
const YT_CHANNEL_ID = /^UC[\w-]+$/;
const YT_HANDLE = /^[\w.-]{3,30}$/;

/** Twitch / YouTube channel URL → platform + Twitch login (lowercase) | YouTube UC… id | YouTube @handle. */
export function parseChannelUrl(raw: string): ParsedChannel {
  const text = raw.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw new Error(`not a URL: ${raw} (expected a Twitch or YouTube channel link)`);
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);

  if (host === "twitch.tv") {
    const login = parts[0];
    if (!login || !TWITCH_LOGIN.test(login)) throw new Error(`no Twitch channel in ${raw}`);
    return { platform: "TWITCH", channelId: login.toLowerCase() };
  }
  if (host === "youtube.com") {
    if (parts[0] === "channel" && parts[1] && YT_CHANNEL_ID.test(parts[1])) {
      return { platform: "YOUTUBE", channelId: parts[1] };
    }
    if (parts[0]?.startsWith("@") && YT_HANDLE.test(parts[0].slice(1))) {
      return { platform: "YOUTUBE", handle: parts[0].slice(1) };
    }
    throw new Error(`no YouTube channel in ${raw}: use youtube.com/@handle or youtube.com/channel/UC…`);
  }
  throw new Error(`${raw} is not a Twitch or YouTube channel link`);
}

/** Registry key for a YouTube channel added by @handle, until the checker resolves it to UC…. */
export function handleKey(handle: string): string {
  return `handle:${handle.toLowerCase()}`;
}

/** channelId stored for a parsed channel (handle → `handle:<handle>`). */
export function channelKey(p: ParsedChannel): string {
  return "handle" in p ? handleKey(p.handle) : p.channelId;
}

/** URL slug: `<platform>-<name>`, latin. */
export function streamSlug(platform: StreamPlatform, name: string): string {
  return slugify(`${platform.toLowerCase()} ${name}`);
}

/**
 * A player's profile field (`twitchChannel` / `youtubeChannel`) → channel on that platform.
 * Accepts a channel URL, a bare Twitch login, a bare `UC…` id or `@handle`. null when empty or unusable.
 */
export function playerChannel(platform: StreamPlatform, value: string | null | undefined): ParsedChannel | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (platform === "TWITCH" && TWITCH_LOGIN.test(v)) return { platform, channelId: v.toLowerCase() };
  if (platform === "YOUTUBE" && YT_CHANNEL_ID.test(v)) return { platform, channelId: v };
  if (platform === "YOUTUBE" && v.startsWith("@") && YT_HANDLE.test(v.slice(1))) return { platform, handle: v.slice(1) };
  try {
    const p = parseChannelUrl(v);
    return p.platform === platform ? p : null;
  } catch {
    return null;
  }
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
  | { op: "deactivate"; platform: StreamPlatform; channelId: string };

/**
 * Mirror a player's Twitch/YouTube fields into the registry. `existing` = streams linked to this player.
 * Upsert the wanted channel per platform (a resolved YouTube row is matched by its handle);
 * deactivate this player's other active PLAYER streams on that platform. Tournament/streamer rows are never touched.
 */
export function playerStreamOps(
  player: { twitchChannel: string | null; youtubeChannel: string | null },
  existing: RegistryRow[],
): PlayerStreamOp[] {
  const ops: PlayerStreamOp[] = [];
  const wanted: [StreamPlatform, string | null][] = [["TWITCH", player.twitchChannel], ["YOUTUBE", player.youtubeChannel]];
  for (const [platform, value] of wanted) {
    const ch = playerChannel(platform, value);
    let keepId: string | null = null;
    if (ch) {
      if ("handle" in ch) {
        const h = ch.handle.toLowerCase();
        const resolved = existing.find((e) => e.platform === platform && e.handle?.toLowerCase() === h && !e.channelId.startsWith("handle:"));
        keepId = resolved?.channelId ?? handleKey(ch.handle);
        ops.push({ op: "upsert", platform, channelId: keepId, handle: ch.handle });
      } else {
        keepId = ch.channelId;
        ops.push({ op: "upsert", platform, channelId: keepId });
      }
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

/** Apply `playerStreamOps` for one player (call inside the transaction that wrote the player). */
export async function syncPlayerStreams(
  tx: Prisma.TransactionClient,
  player: { id: string; slug: string; nameEn: string; twitchChannel: string | null; youtubeChannel: string | null },
): Promise<PlayerStreamOp[]> {
  const existing = await tx.stream.findMany({
    where: { playerId: player.id },
    select: { platform: true, channelId: true, handle: true, kind: true, active: true },
  });
  const ops = playerStreamOps(player, existing);
  for (const op of ops) {
    const key = { channelId_platform: { channelId: op.channelId, platform: op.platform } };
    if (op.op === "deactivate") {
      await tx.stream.update({ where: key, data: { active: false, isLive: false, videoId: null, viewerCount: null, startedAt: null } });
      continue;
    }
    const found = await tx.stream.findUnique({ where: key, select: { id: true } });
    if (found) {
      await tx.stream.update({ where: key, data: { playerId: player.id, active: true, ...(op.handle && { handle: op.handle }) } });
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

/** Other live streams, in list order. */
export function alsoLive<T extends { slug: string; isLive: boolean }>(sorted: T[], slug: string, max = 4): T[] {
  return sorted.filter((s) => s.isLive && s.slug !== slug).slice(0, max);
}

/** Columns of a public stream (list item / page). */
export const publicStreamSelect = {
  slug: true, kind: true, platform: true, channelId: true, handle: true, channelName: true, avatarUrl: true, lang: true,
  isLive: true, title: true, viewerCount: true, thumbnailUrl: true, videoId: true, startedAt: true,
  player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true, flagEmoji: true } },
  festival: { select: { slug: true, nameEn: true, nameRu: true, coverUrl: true } },
} as const;
