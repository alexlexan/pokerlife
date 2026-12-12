import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { FollowItem, MyFollows, Subscription } from "@/types/api";
import { followersKey } from "@/entities/player";
import { MY_FOLLOWS_KEY, addPendingSubscription, bumpFollowers, isPendingSubscription, removeSubscription, setFollowNotify } from "./cache";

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

  it("pending subscription to a stream channel", () => {
    const qc = new QueryClient();
    qc.setQueryData<Subscription[]>(["subscriptions"], []);
    addPendingSubscription(qc, { streamId: "st1" });
    const [sub] = qc.getQueryData<Subscription[]>(["subscriptions"])!;
    expect(sub).toMatchObject({ id: "pending:st1", streamId: "st1", playerId: null, mediaSourceId: null, notify: true });
  });
});

const follow = (id: string, notify: boolean): FollowItem => ({
  id, kind: "PLAYER", targetId: `pl-${id}`, slug: id, nameEn: id, nameRu: null, avatarUrl: null, href: null, notify,
  live: null, platform: null, prizeTotal: null, lastPostAt: null, lastLiveAt: null, hasStream: false,
});

describe("the tab's bell", () => {
  it("flips one subscription in the cached list; nothing cached → nothing written", () => {
    const qc = new QueryClient();
    qc.setQueryData<MyFollows>(MY_FOLLOWS_KEY, { items: [follow("s1", true), follow("s2", true)], suggestions: [] });
    setFollowNotify(qc, "s2", false);
    expect(qc.getQueryData<MyFollows>(MY_FOLLOWS_KEY)!.items.map((i) => i.notify)).toEqual([true, false]);
    const empty = new QueryClient();
    setFollowNotify(empty, "s1", false);
    expect(empty.getQueryData(MY_FOLLOWS_KEY)).toBeUndefined();
  });
});
