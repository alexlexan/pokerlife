import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { fakePrisma } from "../../../test/fakePrisma";
import { NEWS_FEED_WHERE } from "../postDto";
import { refContext, resetRefCaches } from "./refs";

const now = new Date("2026-12-13T10:00:00Z");
let calls: string[] = [];
let postWhere: unknown[] = [];
beforeEach(() => {
  resetRefCaches();
  calls = [];
  postWhere = [];
  h.db = fakePrisma({
    "stream.findMany": () => {
      calls.push("streams");
      const fresh = new Date(now.getTime() - 60_000);
      return [
        { id: "s1", isLive: true, startedAt: new Date(1765000000000), lastChecked: fresh },
        { id: "s2", isLive: true, startedAt: null, lastChecked: fresh },
        { id: "s3", isLive: true, startedAt: null, lastChecked: new Date(now.getTime() - 11 * 60_000) }, // stale: the checker stopped
        { id: "s4", isLive: true, startedAt: null, lastChecked: null },
      ];
    },
    "festival.findMany": () => {
      calls.push("festivals");
      return [
        { id: "f1", startDate: new Date("2026-12-10T00:00:00Z"), endDate: new Date("2026-12-20T00:00:00Z"), status: "UPCOMING", timezone: "Europe/Moscow" },
        { id: "f2", startDate: new Date("2026-11-01T00:00:00Z"), endDate: new Date("2026-11-05T00:00:00Z"), status: "ONGOING", timezone: null },
      ];
    },
    "post.findMany": (a: { where: { id: { in: string[] } } }) => {
      calls.push(`posts:${a.where.id.in.join(",")}`);
      postWhere.push(a.where);
      return a.where.id.in.filter((id) => id !== "p9").map((id) => ({ id }));
    },
  });
});

describe("refContext", () => {
  it("live streams with their start; only ONGOING live-coverage festivals (phase from the dates)", async () => {
    const c = await refContext([{ key: "viewer", ref: "s1" }], now);
    expect([...c.streams]).toEqual([["s1", 1765000000000], ["s2", null]]);
    expect([...c.festivals]).toEqual(["f1"]);
    expect(c.games.has("texas-holdem")).toBe(true);
  });
  it("a stale live flag (not confirmed by the checker for 10+ minutes, as on the site) is not live", async () => {
    const c = await refContext([{ key: "viewer", ref: "s3" }], now);
    expect(c.streams.has("s3")).toBe(false);
    expect(c.streams.has("s4")).toBe(false);
  });
  it("the live snapshot is read once a minute for the whole process", async () => {
    await refContext([{ key: "fan-live", ref: "f1" }], now);
    await refContext([{ key: "night-session", ref: "s:s1" }], new Date(now.getTime() + 59_000));
    expect(calls.filter((c) => c === "streams")).toHaveLength(1);
    await refContext([{ key: "viewer", ref: "s1" }], new Date(now.getTime() + 61_000));
    expect(calls.filter((c) => c === "streams")).toHaveLength(2);
  });
  it("no live read for learn and reader marks", async () => {
    await refContext([{ key: "glossary", ref: "nuts" }], now);
    expect(calls).toEqual([]);
  });
  it("published news-feed posts by a batched read, then from the cache", async () => {
    const a = await refContext([{ key: "reader", ref: "p1" }, { key: "reader", ref: "p9" }], now);
    expect([...a.posts]).toEqual(["p1"]);
    await refContext([{ key: "reader", ref: "p1" }, { key: "reader", ref: "p2" }], now);
    expect(calls).toEqual(["posts:p1,p9", "posts:p2"]);
    expect(postWhere[0]).toEqual({ id: { in: ["p1", "p9"] }, published: true, AND: [NEWS_FEED_WHERE] }); // owner amendment
  });
  it("a cached post expires after 10 minutes", async () => {
    await refContext([{ key: "reader", ref: "p1" }], now);
    await refContext([{ key: "reader", ref: "p1" }], new Date(now.getTime() + 11 * 60_000));
    expect(calls).toEqual(["posts:p1", "posts:p1"]);
  });
});
