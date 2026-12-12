// api/src/routes/me-subscriptions.ts — tab «Подписки»: my follows as cards + suggestions (lib/follows.ts).
// Mounted inside routes/me.ts, behind its requireAuth (so the user is resolved once per request).
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import type { AuthRequest } from "../middleware/auth";
import { STALE_LIVE_MS } from "../lib/streams";
import {
  SUGGESTIONS_MAX, mediaTarget, pickSuggestions, playerTarget, sortFollows, streamTarget, withLastPosts,
  type FollowKind, type FollowTarget,
} from "../lib/follows";

const router = Router();

const LIVE_COLS = { platform: true, isLive: true, lastChecked: true, viewerCount: true, lastLiveAt: true } as const;
const PLAYER_FACE = {
  id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true, totalLive: true,
  streams: { where: { active: true }, select: LIVE_COLS },
} as const;
const STREAM_FACE = { id: true, slug: true, channelName: true, avatarUrl: true, active: true, ...LIVE_COLS } as const;
const MEDIA_FACE = { id: true, slug: true, name: true, avatarUrl: true, tgChannel: true, xHandle: true } as const;

/** Cards on the tab (filters and search run in the browser over all of them). */
const FOLLOWS_MAX = 500;
/** Live channels looked at for suggestions. */
const LIVE_SCAN = 10;

const keyOf = (t: { kind: FollowKind; targetId: string }) => `${t.kind}:${t.targetId}`;

// GET /me/subscriptions — { items, suggestions } (contracts/follows.ts)
router.get("/subscriptions", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const now = new Date();
  const subs = await prisma.subscription.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: FOLLOWS_MAX,
    select: {
      id: true, notify: true, createdAt: true,
      player: { select: PLAYER_FACE },
      stream: { select: { ...STREAM_FACE, player: { select: PLAYER_FACE } } },
      mediaSource: { select: MEDIA_FACE },
    },
  });
  // a channel that has a player is shown as the player (the follow may predate the link); one card per player
  const seenPlayers = new Set(subs.flatMap((s) => (s.player ? [s.player.id] : [])));
  const rows = subs.flatMap((s) => {
    let target: FollowTarget | null = null;
    if (s.player) target = playerTarget(s.player, now);
    else if (s.stream?.player) {
      if (!seenPlayers.has(s.stream.player.id)) {
        seenPlayers.add(s.stream.player.id);
        target = playerTarget(s.stream.player, now);
      }
    } else if (s.stream) target = streamTarget(s.stream, now);
    else if (s.mediaSource) target = mediaTarget(s.mediaSource);
    return target ? [{ target, id: s.id, notify: s.notify, createdAt: s.createdAt }] : [];
  });
  const followed = new Set(rows.map((r) => keyOf(r.target)));
  const idsOf = (kind: FollowKind) => rows.filter((r) => r.target.kind === kind).map((r) => r.target.targetId);

  // Suggestions: live channels (a player's channel suggests the player), then players and media by followers
  const [liveStreams, players, media] = await Promise.all([
    prisma.stream.findMany({
      where: { active: true, isLive: true, lastChecked: { gte: new Date(now.getTime() - STALE_LIVE_MS) } },
      orderBy: { viewerCount: { sort: "desc", nulls: "last" } },
      take: LIVE_SCAN,
      select: { ...STREAM_FACE, player: { select: { ...PLAYER_FACE, isActive: true } } },
    }),
    prisma.player.findMany({
      where: { isActive: true, id: { notIn: idsOf("PLAYER") } },
      orderBy: [{ subscriptions: { _count: "desc" } }, { totalLive: { sort: "desc", nulls: "last" } }],
      take: SUGGESTIONS_MAX,
      select: PLAYER_FACE,
    }),
    prisma.mediaSource.findMany({
      where: { active: true, id: { notIn: idsOf("MEDIA") } },
      orderBy: [{ subscriptions: { _count: "desc" } }, { name: "asc" }],
      take: SUGGESTIONS_MAX,
      select: MEDIA_FACE,
    }),
  ]);
  const notFollowed = (ts: FollowTarget[]) => ts.filter((t) => !followed.has(keyOf(t)));
  const picked = pickSuggestions([
    notFollowed(liveStreams.flatMap((s) => {
      if (!s.player) return [streamTarget(s, now)];
      return s.player.isActive ? [playerTarget(s.player, now)] : []; // an inactive player has no page: not suggested
    })),
    notFollowed(players.map((p) => playerTarget(p, now))),
    notFollowed(media.map(mediaTarget)),
  ]);

  // Newest post of every player / media on the page (items and suggestions together)
  const all = [...rows.map((r) => r.target), ...picked];
  const ofKind = (kind: FollowKind) => all.filter((t) => t.kind === kind).map((t) => t.targetId);
  const [postsByPlayer, postsByMedia] = await Promise.all([
    prisma.post.groupBy({ by: ["playerId"], where: { published: true, playerId: { in: ofKind("PLAYER") } }, _max: { createdAt: true } }),
    prisma.post.groupBy({ by: ["mediaSourceId"], where: { published: true, mediaSourceId: { in: ofKind("MEDIA") } }, _max: { createdAt: true } }),
  ]);
  const byPlayer = new Map<string, Date>();
  for (const g of postsByPlayer) if (g.playerId && g._max.createdAt) byPlayer.set(g.playerId, g._max.createdAt);
  const byMedia = new Map<string, Date>();
  for (const g of postsByMedia) if (g.mediaSourceId && g._max.createdAt) byMedia.set(g.mediaSourceId, g._max.createdAt);
  const fill = (t: FollowTarget) => withLastPosts(t, byPlayer, byMedia);

  res.json({
    items: sortFollows(rows.map((r) => ({ item: { ...fill(r.target), id: r.id, notify: r.notify }, createdAt: r.createdAt }))),
    suggestions: picked.map((t) => ({ ...fill(t), id: null, notify: false })),
  });
}));

export default router;
