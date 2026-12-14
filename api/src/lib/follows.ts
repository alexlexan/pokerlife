// api/src/lib/follows.ts — tab «Подписки» (GET /me/subscriptions): follow targets as cards, their order, suggestions.
import { isStaleLive } from "./streams";

export type FollowKind = "PLAYER" | "STREAMER" | "MEDIA";
export type StreamPlatform = "TWITCH" | "YOUTUBE";
export type Live = { viewers: number | null };

/** Prisma selects of the card faces (GET /me/subscriptions, GET /me/notifications). */
export const LIVE_COLS = { platform: true, isLive: true, lastChecked: true, viewerCount: true, lastLiveAt: true } as const;
export const PLAYER_FACE = {
  id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true, totalLive: true, totalEarnings: true,
  streams: { where: { active: true }, select: LIVE_COLS },
} as const;
export const STREAM_FACE = { id: true, slug: true, channelName: true, avatarUrl: true, active: true, ...LIVE_COLS } as const;
export const MEDIA_FACE = { id: true, slug: true, name: true, avatarUrl: true, tgChannel: true, xHandle: true } as const;

/** Live columns of a Stream row. */
export type LiveCols = {
  platform: StreamPlatform;
  isLive: boolean;
  lastChecked: Date | null;
  viewerCount: number | null;
  lastLiveAt: Date | null;
};
export type PlayerFace = {
  id: string; slug: string; nameEn: string; nameRu: string | null; photoUrl: string | null; totalLive: number | null; totalEarnings: number | null;
  /** Active channels only. */
  streams: LiveCols[];
};
/** `active: false` — a channel the registry stopped tracking: it stays on the tab (to unfollow) but has no page. */
export type StreamFace = LiveCols & { id: string; slug: string; channelName: string; avatarUrl: string | null; active?: boolean };
export type MediaFace = { id: string; slug: string; name: string; avatarUrl: string | null; tgChannel: string | null; xHandle: string | null };

/** A card without the subscription part (contracts/follows.ts → FollowItem). */
export type FollowTarget = {
  kind: FollowKind;
  targetId: string;
  slug: string;
  nameEn: string;
  nameRu: string | null;
  avatarUrl: string | null;
  href: string | null;
  live: Live | null;
  platform: StreamPlatform | null;
  prizeTotal: number | null;
  lastPostAt: string | null;
  lastLiveAt: string | null;
  hasStream: boolean;
};
export type FollowItem = FollowTarget & { id: string | null; notify: boolean };

/** Live now, with viewers; a flag the checker has not confirmed for 10 min reads as offline (lib/streams.ts). */
export const liveOf = (s: { isLive: boolean; lastChecked: Date | null; viewerCount: number | null }, now: Date): Live | null =>
  s.isLive && !isStaleLive(s, now) ? { viewers: s.viewerCount } : null;

export function playerTarget(p: PlayerFace, now: Date): FollowTarget {
  const best = p.streams
    .flatMap((s) => {
      const live = liveOf(s, now);
      return live ? [{ platform: s.platform, live }] : [];
    })
    .sort((a, b) => (b.live.viewers ?? 0) - (a.live.viewers ?? 0))[0];
  return {
    kind: "PLAYER",
    targetId: p.id,
    slug: p.slug,
    nameEn: p.nameEn,
    nameRu: p.nameRu,
    avatarUrl: p.photoUrl,
    href: `/players/${p.slug}`,
    live: best?.live ?? null,
    platform: best?.platform ?? p.streams[0]?.platform ?? null,
    prizeTotal: p.totalEarnings,
    lastPostAt: null,
    lastLiveAt: null,
    hasStream: p.streams.length > 0,
  };
}

export function streamTarget(s: StreamFace, now: Date): FollowTarget {
  return {
    kind: "STREAMER",
    targetId: s.id,
    slug: s.slug,
    nameEn: s.channelName,
    nameRu: null,
    avatarUrl: s.avatarUrl,
    href: s.active === false ? null : `/streams/${s.slug}`,
    live: liveOf(s, now),
    platform: s.platform,
    prizeTotal: null,
    lastPostAt: null,
    lastLiveAt: s.lastLiveAt?.toISOString() ?? null,
    hasStream: true,
  };
}

/** The site has no media pages: the card opens the source's Telegram channel, else its X account. */
export const mediaHref = (m: Pick<MediaFace, "tgChannel" | "xHandle">): string | null =>
  m.tgChannel ? `https://t.me/${m.tgChannel}` : m.xHandle ? `https://x.com/${m.xHandle}` : null;

export function mediaTarget(m: MediaFace): FollowTarget {
  return {
    kind: "MEDIA",
    targetId: m.id,
    slug: m.slug,
    nameEn: m.name,
    nameRu: null,
    avatarUrl: m.avatarUrl,
    href: mediaHref(m),
    live: null,
    platform: null,
    prizeTotal: null,
    lastPostAt: null,
    lastLiveAt: null,
    hasStream: false,
  };
}

/** Live first, then the newest subscription first; the id breaks a tie (the same order on every request). */
export const sortFollows = (rows: { item: FollowItem; createdAt: Date }[]): FollowItem[] =>
  [...rows]
    .sort((a, b) => Number(!!b.item.live) - Number(!!a.item.live) || b.createdAt.getTime() - a.createdAt.getTime() || (b.item.id ?? "").localeCompare(a.item.id ?? ""))
    .map((r) => r.item);

export const SUGGESTIONS_MAX = 5;
export const SUGGESTIONS_PER_KIND = 3;

/** Candidate groups in priority order (live, players, media) → no duplicates, ≤ perKind of a kind, ≤ max in all. */
export function pickSuggestions(groups: FollowTarget[][], max = SUGGESTIONS_MAX, perKind = SUGGESTIONS_PER_KIND): FollowTarget[] {
  const out: FollowTarget[] = [];
  const seen = new Set<string>();
  const ofKind = new Map<FollowKind, number>();
  for (const t of groups.flat()) {
    if (out.length >= max) break;
    const key = `${t.kind}:${t.targetId}`;
    const n = ofKind.get(t.kind) ?? 0;
    if (seen.has(key) || n >= perKind) continue;
    seen.add(key);
    ofKind.set(t.kind, n + 1);
    out.push(t);
  }
  return out;
}

/** lastPostAt of a player / media from the newest-post maps (post.groupBy by playerId / mediaSourceId). */
export function withLastPosts(t: FollowTarget, byPlayer: Map<string, Date>, byMedia: Map<string, Date>): FollowTarget {
  const at = t.kind === "PLAYER" ? byPlayer.get(t.targetId) : t.kind === "MEDIA" ? byMedia.get(t.targetId) : undefined;
  return at ? { ...t, lastPostAt: at.toISOString() } : t;
}
