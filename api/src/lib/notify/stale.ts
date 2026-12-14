// api/src/lib/notify/stale.ts — outbox rows whose reason is gone by send time (jobs/notify-cron.ts drops them unsent):
// the post was unpublished or deleted, the channel is no longer live, the result row is gone, or the user unfollowed /
// turned the bell off (BIG_RESULT ignores the bell, as when queued — detectors.ts). The target comes from the row's
// dedupeKey (schema: Notification.dedupeKey, written by detectors.ts). Lookups are batched: one query per table per batch.
import { prisma } from "../prisma";

export type Target =
  | { type: "post"; postId: string }
  | { type: "liveStream"; streamId: string }
  | { type: "livePlayer"; playerId: string }
  | { type: "resultPlayer"; playerId: string }
  | { type: "result"; resultId: string };

/**
 * post:<postId> | live:player:<playerId>:<session> | live:<streamId>:<session> | result:<playerId>:<externalId> |
 * result:<resultId>; null = a key without a target (TEST) — never stale.
 */
export function parseDedupeKey(key: string): Target | null {
  const [head, a, b] = key.split(":");
  if (!a) return null;
  if (head === "post") return { type: "post", postId: a };
  if (head === "live") return a === "player" ? (b ? { type: "livePlayer", playerId: b } : null) : { type: "liveStream", streamId: a };
  if (head === "result") return b !== undefined ? { type: "resultPlayer", playerId: a } : { type: "result", resultId: a };
  return null;
}

type Row = { id: string; userId: string; dedupeKey: string };
type Follow = { playerIds: string[]; mediaSourceIds: string[]; streamIds: string[]; bell: boolean };

const uniq = <T>(xs: T[]) => [...new Set(xs)];

/** Ids of the rows to drop. */
export async function staleRowIds(rows: Row[]): Promise<Set<string>> {
  const parsed = rows.map((r) => ({ r, t: parseDedupeKey(r.dedupeKey) })).filter((x): x is { r: Row; t: Target } => x.t !== null);
  if (!parsed.length) return new Set();
  const ids = <K extends Target["type"]>(type: K, f: (t: Extract<Target, { type: K }>) => string) =>
    uniq(parsed.flatMap(({ t }) => (t.type === type ? [f(t as Extract<Target, { type: K }>)] : [])));

  const postIds = ids("post", (t) => t.postId);
  const streamIds = ids("liveStream", (t) => t.streamId);
  const livePlayerIds = ids("livePlayer", (t) => t.playerId);
  const resultIds = ids("result", (t) => t.resultId);

  const [posts, streams, playerStreams, results] = await Promise.all([
    postIds.length
      ? prisma.post.findMany({ where: { id: { in: postIds } }, select: { id: true, published: true, playerId: true, mediaSourceId: true, players: { select: { playerId: true } } } })
      : [],
    streamIds.length ? prisma.stream.findMany({ where: { id: { in: streamIds } }, select: { id: true, isLive: true, playerId: true } }) : [],
    livePlayerIds.length
      ? prisma.stream.findMany({ where: { playerId: { in: livePlayerIds }, active: true }, select: { id: true, isLive: true, playerId: true } })
      : [],
    resultIds.length ? prisma.playerResult.findMany({ where: { id: { in: resultIds } }, select: { id: true, playerId: true } }) : [],
  ]);
  const postById = new Map(posts.map((p) => [p.id, p]));
  const streamById = new Map(streams.map((s) => [s.id, s]));
  const resultById = new Map(results.map((x) => [x.id, x]));

  // what each row's user must still follow; null = the target itself is gone
  const follows = new Map<string, Follow | null>();
  for (const { r, t } of parsed) {
    let f: Follow | null = null;
    if (t.type === "post") {
      const p = postById.get(t.postId);
      if (p?.published) {
        const playerIds = uniq([...(p.playerId ? [p.playerId] : []), ...p.players.map((x) => x.playerId)]);
        f = { playerIds, mediaSourceIds: p.mediaSourceId ? [p.mediaSourceId] : [], streamIds: [], bell: true };
      }
    } else if (t.type === "liveStream") {
      const s = streamById.get(t.streamId);
      if (s?.isLive) f = { playerIds: s.playerId ? [s.playerId] : [], mediaSourceIds: [], streamIds: [s.id], bell: true };
    } else if (t.type === "livePlayer") {
      const own = playerStreams.filter((s) => s.playerId === t.playerId);
      if (own.some((s) => s.isLive)) f = { playerIds: [t.playerId], mediaSourceIds: [], streamIds: own.map((s) => s.id), bell: true };
    } else if (t.type === "resultPlayer") {
      f = { playerIds: [t.playerId], mediaSourceIds: [], streamIds: [], bell: false };
    } else {
      const x = resultById.get(t.resultId);
      if (x) f = { playerIds: [x.playerId], mediaSourceIds: [], streamIds: [], bell: false };
    }
    follows.set(r.id, f);
  }

  const live = [...follows.values()].filter((f): f is Follow => f !== null);
  const all = (k: keyof Omit<Follow, "bell">) => uniq(live.flatMap((f) => f[k]));
  const [pIds, mIds, sIds] = [all("playerIds"), all("mediaSourceIds"), all("streamIds")];
  const or = [
    ...(pIds.length ? [{ playerId: { in: pIds } }] : []),
    ...(mIds.length ? [{ mediaSourceId: { in: mIds } }] : []),
    ...(sIds.length ? [{ streamId: { in: sIds } }] : []),
  ];
  const userIds = uniq(parsed.filter(({ r }) => follows.get(r.id)).map(({ r }) => r.userId));
  const subs = or.length && userIds.length
    ? await prisma.subscription.findMany({
      where: { userId: { in: userIds }, OR: or },
      select: { userId: true, playerId: true, mediaSourceId: true, streamId: true, notify: true },
    })
    : [];
  const subsOf = new Map<string, typeof subs>();
  for (const s of subs) subsOf.set(s.userId, [...(subsOf.get(s.userId) ?? []), s]);

  const stale = new Set<string>();
  for (const { r } of parsed) {
    const f = follows.get(r.id);
    const ok = !!f && (subsOf.get(r.userId) ?? []).some((s) => (s.notify || !f.bell) && (
      (!!s.playerId && f.playerIds.includes(s.playerId)) ||
      (!!s.mediaSourceId && f.mediaSourceIds.includes(s.mediaSourceId)) ||
      (!!s.streamId && f.streamIds.includes(s.streamId))
    ));
    if (!ok) stale.add(r.id);
  }
  return stale;
}
