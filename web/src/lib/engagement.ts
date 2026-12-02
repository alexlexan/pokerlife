import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { Post, PostStats, PostSummary, Subscription } from "@/types/api";

/**
 * Live engagement numbers: likes, comments, followers. Lists and pages are cached (SSR/ISR, shared caches),
 * so the client reads the counters from never-cached endpoints after hydration (GET /posts/stats,
 * GET /players/:slug/followers) and every mutation writes the same numbers to every cache that shows them.
 * Pure functions over a QueryClient — the hooks call them, the tests drive them directly.
 */

export type PostStat = PostStats["stats"][number];
export type Counters = Pick<PostStat, "likeCount" | "commentsCount" | "likedByMe">;
type Countable = { id: string; likeCount: number; commentsCount?: number; likedByMe?: boolean };
type Feed = { pages: PostSummary[][]; pageParams: unknown[] };
type Snapshot = [QueryKey, unknown][];

/** Max ids per GET /posts/stats (the API's limit). */
export const STATS_BATCH_MAX = 100;

export const postStatsKey = (postId: string, signedIn: boolean) => ["post-stats", postId, signedIn ? "user" : "guest"] as const;
export const followersKey = (playerId: string) => ["followers", playerId] as const;

/** What a card shows: the live stats once loaded, else the post's own (possibly cached) numbers. */
export function mergeStats(post: Countable, stats: PostStat | null | undefined): Counters {
  return {
    likeCount: stats?.likeCount ?? post.likeCount,
    commentsCount: stats?.commentsCount ?? post.commentsCount ?? 0,
    likedByMe: stats?.likedByMe ?? post.likedByMe ?? false,
  };
}

/** The optimistic result of a like click, from what the viewer sees. */
export function nextLike(current: Pick<Counters, "likedByMe" | "likeCount">) {
  return {
    liked: !current.likedByMe,
    likeCount: Math.max(0, current.likeCount + (current.likedByMe ? -1 : 1)),
  };
}

/** Apply `fn` to the post in stats, feed pages (["posts"]) and full posts (["post"]). */
function patchPost(qc: QueryClient, postId: string, fn: <T extends Countable>(p: T) => T) {
  qc.setQueriesData<PostStat | null>({ queryKey: ["post-stats", postId] }, (old) => (old ? fn(old) : old));
  qc.setQueriesData<Feed>({ queryKey: ["posts"] }, (old) =>
    old?.pages
      ? { ...old, pages: old.pages.map((page) => (Array.isArray(page) ? page.map((p) => (p.id === postId ? fn(p) : p)) : page)) }
      : old,
  );
  qc.setQueriesData<Post>({ queryKey: ["post"] }, (old) => (old?.id === postId ? fn(old) : old));
}

/** One absolute like state everywhere (optimistic, then the server's answer). */
export function setLikeState(qc: QueryClient, postId: string, state: { liked: boolean; likeCount: number }) {
  patchPost(qc, postId, (p) => ({ ...p, likedByMe: state.liked, likeCount: state.likeCount }));
}

/** Shift the comments count everywhere (never below zero). */
export function bumpComments(qc: QueryClient, postId: string, delta: number) {
  patchPost(qc, postId, (p) => ({ ...p, commentsCount: Math.max(0, (p.commentsCount ?? 0) + delta) }));
}

/** Every cache a like touches, to roll back a failed one. */
export function snapshotEngagement(qc: QueryClient): Snapshot {
  return [
    ...qc.getQueriesData({ queryKey: ["post-stats"] }),
    ...qc.getQueriesData({ queryKey: ["posts"] }),
    ...qc.getQueriesData({ queryKey: ["post"] }),
  ];
}

export function restore(qc: QueryClient, snapshot: Snapshot | undefined) {
  for (const [key, data] of snapshot ?? []) qc.setQueryData(key, data);
}

/** Shift a player's cached followers count (only if it is cached). */
export function bumpFollowers(qc: QueryClient, playerId: string, delta: number) {
  qc.setQueryData<{ followersCount: number }>(followersKey(playerId), (old) =>
    old ? { followersCount: Math.max(0, old.followersCount + delta) } : old,
  );
}

const PENDING = "pending:";

/** A subscription shown before the server confirms it (its id is not a real one yet). */
export function addPendingSubscription(qc: QueryClient, body: { playerId?: string; mediaSourceId?: string }) {
  const pending: Subscription = {
    id: `${PENDING}${body.playerId ?? body.mediaSourceId}`,
    userId: "",
    playerId: body.playerId ?? null,
    mediaSourceId: body.mediaSourceId ?? null,
    player: null,
    mediaSource: null,
  };
  qc.setQueryData<Subscription[]>(["subscriptions"], (old) => (old ? [...old, pending] : old));
}

export const isPendingSubscription = (sub: Subscription) => sub.id.startsWith(PENDING);

export function removeSubscription(qc: QueryClient, subId: string) {
  qc.setQueryData<Subscription[]>(["subscriptions"], (old) => old?.filter((s) => s.id !== subId));
}

/**
 * Batches per-post stats lookups: every id asked in the same tick goes out in one request per token
 * (a feed of 18 cards → one GET /posts/stats). Resolves `null` for an id the API did not return.
 */
export function createStatsBatcher(fetchBatch: (ids: string[], token: string | undefined) => Promise<PostStat[]>) {
  type Waiter = { resolve: (s: PostStat | null) => void; reject: (e: unknown) => void };
  const queues = new Map<string, { token: string | undefined; waiters: Map<string, Waiter[]> }>();

  const flush = (tokenKey: string) => {
    const queue = queues.get(tokenKey);
    queues.delete(tokenKey);
    if (!queue) return;
    const ids = [...queue.waiters.keys()];
    for (let i = 0; i < ids.length; i += STATS_BATCH_MAX) {
      const chunk = ids.slice(i, i + STATS_BATCH_MAX);
      fetchBatch(chunk, queue.token).then(
        (stats) => {
          const byId = new Map(stats.map((s) => [s.id, s]));
          for (const id of chunk) for (const w of queue.waiters.get(id)!) w.resolve(byId.get(id) ?? null);
        },
        (e) => {
          for (const id of chunk) for (const w of queue.waiters.get(id)!) w.reject(e);
        },
      );
    }
  };

  return (id: string, token?: string): Promise<PostStat | null> =>
    new Promise((resolve, reject) => {
      const tokenKey = token ?? "";
      let queue = queues.get(tokenKey);
      if (!queue) {
        queue = { token, waiters: new Map() };
        queues.set(tokenKey, queue);
        setTimeout(() => flush(tokenKey), 0);
      }
      const list = queue.waiters.get(id) ?? [];
      list.push({ resolve, reject });
      queue.waiters.set(id, list);
    });
}
