// Stale outbox rows: the target (post, stream, result) or the user's subscription to it is gone by send time.
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { parseDedupeKey, staleRowIds } from "./stale";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

type Sub = { userId: string; playerId?: string | null; mediaSourceId?: string | null; streamId?: string | null; notify?: boolean };
const sub = (o: Sub) => ({ playerId: null, mediaSourceId: null, streamId: null, notify: true, ...o });

function db(spec: FakeSpec, subs: Sub[]) {
  const calls: Record<string, number> = {};
  const counted = (key: string, f: (a: any) => unknown) => (a: any) => { calls[key] = (calls[key] ?? 0) + 1; return f(a); };
  h.db = fakePrisma({
    "post.findMany": counted("post", () => []),
    "stream.findMany": counted("stream", () => []),
    "playerResult.findMany": counted("result", () => []),
    "subscription.findMany": counted("sub", (a) => subs.map(sub).filter((s) => a.where.userId.in.includes(s.userId))),
    ...Object.fromEntries(Object.entries(spec).map(([k, f]) => [k, counted(k.split(".")[0].replace("playerResult", "result"), typeof f === "function" ? f as (a: any) => unknown : () => f)])),
  });
  return calls;
}
const row = (id: string, kind: string, dedupeKey: string, userId = "u1") => ({ id, userId, kind, dedupeKey });

describe("parseDedupeKey", () => {
  it("reads every key the detectors write", () => {
    expect(parseDedupeKey("post:p1")).toEqual({ type: "post", postId: "p1" });
    expect(parseDedupeKey("live:player:pl1:2026-12-12T11:58:00.000Z")).toEqual({ type: "livePlayer", playerId: "pl1" });
    expect(parseDedupeKey("live:s1:2026-12-12")).toEqual({ type: "liveStream", streamId: "s1" });
    expect(parseDedupeKey("result:pl1:hm:123")).toEqual({ type: "resultPlayer", playerId: "pl1", externalId: "hm:123" });
    expect(parseDedupeKey("result:r1")).toEqual({ type: "result", resultId: "r1" });
    expect(parseDedupeKey("test:abc")).toBeNull();
    expect(parseDedupeKey("")).toBeNull();
  });
});

describe("staleRowIds", () => {
  it("NEW_POST: dropped when the post is unpublished or gone, or no followed player/media with the bell on is left", async () => {
    db({
      "post.findMany": [
        { id: "p1", published: true, playerId: "pl1", mediaSourceId: null, players: [{ playerId: "pl2" }] },
        { id: "p2", published: false, playerId: "pl1", mediaSourceId: null, players: [] },
        { id: "p4", published: true, playerId: null, mediaSourceId: "m1", players: [] },
      ],
    }, [
      { userId: "u1", playerId: "pl2" }, // follows a co-player of p1
      { userId: "u2", playerId: "pl1", notify: false }, // bell off
      { userId: "u3", playerId: "pl9" }, // unsubscribed from pl1, follows someone else
      { userId: "u4", mediaSourceId: "m1" },
    ]);
    const stale = await staleRowIds([
      row("a", "NEW_POST", "post:p1", "u1"),
      row("b", "NEW_POST", "post:p1", "u2"),
      row("c", "NEW_POST", "post:p1", "u3"),
      row("d", "NEW_POST", "post:p2", "u1"), // unpublished
      row("e", "NEW_POST", "post:p3", "u1"), // deleted
      row("f", "NEW_POST", "post:p4", "u4"),
    ]);
    expect([...stale].sort()).toEqual(["b", "c", "d", "e"]);
  });

  it("STREAM_LIVE: dropped when the channel is no longer live, or the subscription/bell is gone", async () => {
    db({
      "stream.findMany": (a: any) => a.where.id
        ? [{ id: "s1", isLive: true, playerId: null }, { id: "s2", isLive: false, playerId: null }]
        : [{ id: "s5", isLive: true, playerId: "pl1" }, { id: "s6", isLive: false, playerId: "pl1" }, { id: "s7", isLive: false, playerId: "pl2" }],
    }, [
      { userId: "u1", streamId: "s1" },
      { userId: "u1", streamId: "s2" },
      { userId: "u2", streamId: "s1", notify: false },
      { userId: "u1", playerId: "pl1" },
      { userId: "u1", playerId: "pl2" },
    ]);
    const stale = await staleRowIds([
      row("a", "STREAM_LIVE", "live:s1:2026-12-12", "u1"),
      row("b", "STREAM_LIVE", "live:s2:2026-12-12", "u1"), // offline
      row("c", "STREAM_LIVE", "live:s1:2026-12-12", "u2"), // bell off
      row("d", "STREAM_LIVE", "live:s3:2026-12-12", "u1"), // channel deleted
      row("e", "STREAM_LIVE", "live:player:pl1:2026-12-12T11:58:00.000Z", "u1"), // one of the player's channels is live
      row("f", "STREAM_LIVE", "live:player:pl2:2026-12-12T11:58:00.000Z", "u1"), // none is
      row("g", "STREAM_LIVE", "live:player:pl1:2026-12-12T11:58:00.000Z", "u3"), // no subscription
    ]);
    expect([...stale].sort()).toEqual(["b", "c", "d", "f", "g"]);
  });

  it("BIG_RESULT: the bell is ignored; dropped when the player is unfollowed or the result is gone", async () => {
    db({
      "playerResult.findMany": [
        { id: "r1", playerId: "pl1", externalId: null },
        { id: "r5", playerId: "pl1", externalId: "hm:1" },
        { id: "r6", playerId: "pl2", externalId: "hm:2" },
      ],
    }, [
      { userId: "u1", playerId: "pl1", notify: false },
    ]);
    const stale = await staleRowIds([
      row("a", "BIG_RESULT", "result:pl1:hm:1", "u1"),
      row("b", "BIG_RESULT", "result:pl2:hm:2", "u1"), // unfollowed
      row("c", "BIG_RESULT", "result:r1", "u1"),
      row("d", "BIG_RESULT", "result:r2", "u1"), // result deleted
      row("e", "BIG_RESULT", "result:pl1:hm:9", "u1"), // results deleted (a wrong Hendon Mob link), still followed
    ]);
    expect([...stale].sort()).toEqual(["b", "d", "e"]);
  });

  it("BIG_RESULT after a player merge: the result moved to the surviving player — checked against that player's followers", async () => {
    db({ "playerResult.findMany": [{ id: "r7", playerId: "plKeep", externalId: "hm:7" }] }, [
      { userId: "u1", playerId: "plKeep" },
    ]);
    const stale = await staleRowIds([
      row("a", "BIG_RESULT", "result:plGone:hm:7", "u1"), // followed the merged-away player: the follow moved too
      row("b", "BIG_RESULT", "result:plGone:hm:7", "u2"), // follows nobody
    ]);
    expect([...stale].sort()).toEqual(["b"]);
  });

  it("BIG_RESULT lookups: one query for ids and Hendon Mob ids together", async () => {
    let where: any;
    const calls = db({ "playerResult.findMany": (a: any) => { where = a.where; return []; } }, []);
    await staleRowIds([row("a", "BIG_RESULT", "result:pl1:hm:1"), row("b", "BIG_RESULT", "result:r1")]);
    expect(calls.result).toBe(1);
    expect(where).toEqual({ OR: [{ id: { in: ["r1"] } }, { externalId: { in: ["hm:1"] } }] });
  });

  it("batched: one query per table for the whole batch; TEST and unknown keys are never stale and cost nothing", async () => {
    let calls = db({}, []);
    expect(await staleRowIds([row("t", "TEST", "test:1"), row("x", "NEW_POST", "weird")])).toEqual(new Set());
    expect(calls).toEqual({});

    calls = db({
      "post.findMany": (a: any) => a.where.id.in.map((id: string) => ({ id, published: true, playerId: "pl1", mediaSourceId: null, players: [] })),
    }, [{ userId: "u1", playerId: "pl1" }, { userId: "u2", playerId: "pl1" }]);
    const rows = Array.from({ length: 50 }, (_, i) => row(`n${i}`, "NEW_POST", `post:p${i % 7}`, i % 2 ? "u1" : "u2"));
    expect(await staleRowIds(rows)).toEqual(new Set());
    expect(calls).toEqual({ post: 1, sub: 1 });
  });
});
