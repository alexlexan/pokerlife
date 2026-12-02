import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { Post, PostSummary, Subscription } from "@/types/api";
import {
  bumpComments,
  bumpFollowers,
  createStatsBatcher,
  followersKey,
  mergeStats,
  nextLike,
  postStatsKey,
  removeSubscription,
  restore,
  setLikeState,
  snapshotEngagement,
  addPendingSubscription,
  isPendingSubscription,
  STATS_BATCH_MAX,
  type PostStat,
} from "./engagement";

const summary = (over: Partial<PostSummary> = {}) => ({ id: "p1", likeCount: 3, commentsCount: 1, ...over }) as PostSummary;
const feed = (posts: PostSummary[]) => ({ pages: [posts], pageParams: [undefined] });

function client() {
  const qc = new QueryClient();
  qc.setQueryData(["posts", {}, "ru"], feed([summary(), summary({ id: "p2", likeCount: 9 })]));
  qc.setQueryData(["post", "slug-1", true], { id: "p1", likeCount: 3, commentsCount: 1, likedByMe: false } as Post);
  qc.setQueryData<PostStat>(postStatsKey("p1", true), { id: "p1", likeCount: 4, commentsCount: 2, likedByMe: false });
  return qc;
}

describe("mergeStats", () => {
  it("prefers the live stats over the (cached) post", () => {
    expect(mergeStats(summary(), { id: "p1", likeCount: 7, commentsCount: 5, likedByMe: true })).toEqual({
      likeCount: 7,
      commentsCount: 5,
      likedByMe: true,
    });
  });
  it("falls back to the post until stats arrive", () => {
    expect(mergeStats(summary({ likedByMe: true }), undefined)).toEqual({ likeCount: 3, commentsCount: 1, likedByMe: true });
    expect(mergeStats({ id: "x", likeCount: 0 }, null)).toEqual({ likeCount: 0, commentsCount: 0, likedByMe: false });
  });
});

describe("nextLike", () => {
  it("toggles from what the viewer sees", () => {
    expect(nextLike({ likedByMe: false, likeCount: 4 })).toEqual({ liked: true, likeCount: 5 });
    expect(nextLike({ likedByMe: true, likeCount: 5 })).toEqual({ liked: false, likeCount: 4 });
    expect(nextLike({ likedByMe: true, likeCount: 0 })).toEqual({ liked: false, likeCount: 0 });
  });
});

describe("setLikeState", () => {
  it("writes the same absolute state to stats, feed pages and full posts", () => {
    const qc = client();
    setLikeState(qc, "p1", { liked: true, likeCount: 5 });
    expect(qc.getQueryData<PostStat>(postStatsKey("p1", true))).toMatchObject({ likeCount: 5, likedByMe: true, commentsCount: 2 });
    const pages = qc.getQueryData<ReturnType<typeof feed>>(["posts", {}, "ru"])!.pages[0];
    expect(pages[0]).toMatchObject({ likeCount: 5, likedByMe: true });
    expect(pages[1]).toMatchObject({ id: "p2", likeCount: 9 });
    expect(qc.getQueryData<Post>(["post", "slug-1", true])).toMatchObject({ likeCount: 5, likedByMe: true });
  });

  it("a snapshot taken before restores everything (failed like)", () => {
    const qc = client();
    const before = snapshotEngagement(qc);
    setLikeState(qc, "p1", { liked: true, likeCount: 5 });
    restore(qc, before);
    expect(qc.getQueryData<PostStat>(postStatsKey("p1", true))).toMatchObject({ likeCount: 4, likedByMe: false });
    expect(qc.getQueryData<Post>(["post", "slug-1", true])).toMatchObject({ likeCount: 3, likedByMe: false });
  });
});

describe("bumpComments", () => {
  it("shifts the count everywhere, never below zero", () => {
    const qc = client();
    bumpComments(qc, "p1", 1);
    expect(qc.getQueryData<PostStat>(postStatsKey("p1", true))!.commentsCount).toBe(3);
    expect(qc.getQueryData<ReturnType<typeof feed>>(["posts", {}, "ru"])!.pages[0][0].commentsCount).toBe(2);
    expect(qc.getQueryData<Post>(["post", "slug-1", true])!.commentsCount).toBe(2);
    bumpComments(qc, "p1", -5);
    expect(qc.getQueryData<PostStat>(postStatsKey("p1", true))!.commentsCount).toBe(0);
  });
});

describe("followers", () => {
  it("bumps a cached count; nothing cached → nothing written", () => {
    const qc = new QueryClient();
    bumpFollowers(qc, "pl1", 1);
    expect(qc.getQueryData(followersKey("pl1"))).toBeUndefined();
    qc.setQueryData(followersKey("pl1"), { followersCount: 7 });
    bumpFollowers(qc, "pl1", 1);
    expect(qc.getQueryData(followersKey("pl1"))).toEqual({ followersCount: 8 });
    bumpFollowers(qc, "pl1", -10);
    expect(qc.getQueryData(followersKey("pl1"))).toEqual({ followersCount: 0 });
  });

  it("pending subscription: added at once, recognised, removed by id", () => {
    const qc = new QueryClient();
    qc.setQueryData<Subscription[]>(["subscriptions"], []);
    addPendingSubscription(qc, { playerId: "pl1" });
    const subs = qc.getQueryData<Subscription[]>(["subscriptions"])!;
    expect(subs).toHaveLength(1);
    expect(subs[0].playerId).toBe("pl1");
    expect(isPendingSubscription(subs[0])).toBe(true);
    removeSubscription(qc, subs[0].id);
    expect(qc.getQueryData(["subscriptions"])).toEqual([]);
  });
});

describe("createStatsBatcher", () => {
  const stat = (id: string): PostStat => ({ id, likeCount: 1, commentsCount: 0, likedByMe: false });

  it("one request for every id asked in the same tick, per token", async () => {
    const fetchBatch = vi.fn(async (ids: string[]) => ids.filter((id) => id !== "gone").map(stat));
    const load = createStatsBatcher(fetchBatch);
    const [a, b, gone, c] = await Promise.all([load("a"), load("b"), load("gone"), load("c", "tok")]);
    expect(a).toEqual(stat("a"));
    expect(b).toEqual(stat("b"));
    expect(gone).toBeNull();
    expect(c).toEqual(stat("c"));
    expect(fetchBatch).toHaveBeenCalledTimes(2);
    expect(fetchBatch).toHaveBeenCalledWith(["a", "b", "gone"], undefined);
    expect(fetchBatch).toHaveBeenCalledWith(["c"], "tok");
  });

  it("dedupes ids and splits into chunks of the API max", async () => {
    const fetchBatch = vi.fn(async (ids: string[]) => ids.map(stat));
    const load = createStatsBatcher(fetchBatch);
    const ids = Array.from({ length: STATS_BATCH_MAX + 1 }, (_, i) => `p${i}`);
    await Promise.all([...ids, "p0"].map((id) => load(id)));
    expect(fetchBatch).toHaveBeenCalledTimes(2);
    expect(fetchBatch.mock.calls[0][0]).toHaveLength(STATS_BATCH_MAX);
    expect(fetchBatch.mock.calls[1][0]).toEqual([`p${STATS_BATCH_MAX}`]);
  });

  it("a failed request rejects every id of its batch", async () => {
    const load = createStatsBatcher(async () => {
      throw new Error("down");
    });
    await expect(Promise.all([load("a"), load("b")])).rejects.toThrow("down");
  });
});
