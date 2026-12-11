import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { Subscription } from "@/types/api";
import { followersKey } from "@/entities/player";
import { addPendingSubscription, bumpFollowers, isPendingSubscription, removeSubscription } from "./cache";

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
