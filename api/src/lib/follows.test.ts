// api/src/lib/follows.test.ts
import { describe, it, expect } from "vitest";
import {
  liveOf, mediaHref, mediaTarget, pickSuggestions, playerTarget, sortFollows, streamTarget, withLastPosts,
  type FollowItem, type FollowKind, type FollowTarget, type LiveCols,
} from "./follows";

const now = new Date("2026-12-12T12:00:00Z");
const fresh = new Date("2026-12-12T11:58:00Z");
const stale = new Date("2026-12-12T11:00:00Z");
const cols = (o: Partial<LiveCols> = {}): LiveCols => ({
  platform: "TWITCH", isLive: false, lastChecked: null, viewerCount: null, lastLiveAt: null, ...o,
});
const media = { id: "ms1", slug: "pokernews", name: "PokerNews", avatarUrl: null, tgChannel: null, xHandle: null };
const target = (kind: FollowKind, targetId: string): FollowTarget => ({ ...mediaTarget({ ...media, id: targetId }), kind });

describe("liveOf", () => {
  it("live only when the checker confirmed it within 10 min", () => {
    expect(liveOf(cols({ isLive: true, lastChecked: fresh, viewerCount: 7 }), now)).toEqual({ viewers: 7 });
    expect(liveOf(cols({ isLive: true, lastChecked: stale, viewerCount: 7 }), now)).toBeNull();
    expect(liveOf(cols({ lastChecked: fresh }), now)).toBeNull();
  });
});

describe("targets", () => {
  const player = { id: "pl1", slug: "ivan", nameEn: "Ivan Petrov", nameRu: "Иван Петров", photoUrl: "p.jpg", totalLive: 300_000, totalEarnings: 1_800_000 };

  it("player: the most-watched live channel; otherwise the first channel's platform", () => {
    const live = playerTarget({
      ...player,
      streams: [
        cols({ platform: "YOUTUBE", isLive: true, lastChecked: fresh, viewerCount: 10 }),
        cols({ platform: "TWITCH", isLive: true, lastChecked: fresh, viewerCount: 50 }),
      ],
    }, now);
    expect(live).toEqual({
      kind: "PLAYER", targetId: "pl1", slug: "ivan", nameEn: "Ivan Petrov", nameRu: "Иван Петров", avatarUrl: "p.jpg",
      href: "/players/ivan", live: { viewers: 50 }, platform: "TWITCH", prizeTotal: 1_800_000,
      lastPostAt: null, lastLiveAt: null, hasStream: true,
    });
    expect(playerTarget({ ...player, streams: [cols({ platform: "YOUTUBE" })] }, now)).toMatchObject({ live: null, platform: "YOUTUBE", hasStream: true });
    expect(playerTarget({ ...player, streams: [] }, now)).toMatchObject({ live: null, platform: null, hasStream: false });
  });

  it("streamer: channel name, platform, last live time", () => {
    const s = streamTarget({ id: "st1", slug: "twitch-fox", channelName: "Fox", avatarUrl: null, ...cols({ lastLiveAt: new Date("2026-12-09T20:00:00Z") }) }, now);
    expect(s).toEqual({
      kind: "STREAMER", targetId: "st1", slug: "twitch-fox", nameEn: "Fox", nameRu: null, avatarUrl: null,
      href: "/streams/twitch-fox", live: null, platform: "TWITCH", prizeTotal: null,
      lastPostAt: null, lastLiveAt: "2026-12-09T20:00:00.000Z", hasStream: true,
    });
  });

  it("media: links to its Telegram channel, else X, else nowhere", () => {
    expect(mediaHref({ tgChannel: "pokernews", xHandle: "pn" })).toBe("https://t.me/pokernews");
    expect(mediaHref({ tgChannel: null, xHandle: "pn" })).toBe("https://x.com/pn");
    expect(mediaHref({ tgChannel: null, xHandle: null })).toBeNull();
    expect(mediaTarget({ ...media, tgChannel: "pokernews" })).toMatchObject({ kind: "MEDIA", nameEn: "PokerNews", href: "https://t.me/pokernews", hasStream: false });
  });
});

describe("sortFollows", () => {
  const item = (id: string, liveNow: boolean): FollowItem => ({ ...target("PLAYER", id), id, notify: true, live: liveNow ? { viewers: 1 } : null });
  it("live first, then the newest subscription", () => {
    const sorted = sortFollows([
      { item: item("a", false), createdAt: new Date("2026-12-01") },
      { item: item("b", true), createdAt: new Date("2026-11-01") },
      { item: item("c", false), createdAt: new Date("2026-12-05") },
    ]);
    expect(sorted.map((i) => i.id)).toEqual(["b", "c", "a"]);
  });
});

describe("pickSuggestions", () => {
  it("groups in order, no duplicates, ≤3 of a kind, 5 in all", () => {
    const picked = pickSuggestions([
      [target("STREAMER", "st1"), target("PLAYER", "pl1")],
      [target("PLAYER", "pl1"), target("PLAYER", "pl2"), target("PLAYER", "pl3"), target("PLAYER", "pl4")],
      [target("MEDIA", "ms1"), target("MEDIA", "ms2")],
    ]);
    expect(picked.map((t) => `${t.kind}:${t.targetId}`)).toEqual(["STREAMER:st1", "PLAYER:pl1", "PLAYER:pl2", "PLAYER:pl3", "MEDIA:ms1"]);
  });
  it("fewer when there is not enough", () => {
    expect(pickSuggestions([[], [target("PLAYER", "pl1")], []])).toHaveLength(1);
  });
});

describe("withLastPosts", () => {
  it("fills lastPostAt of players and media", () => {
    const byPlayer = new Map([["pl1", new Date("2026-12-12T09:00:00Z")]]);
    const byMedia = new Map([["ms1", new Date("2026-12-11T09:00:00Z")]]);
    expect(withLastPosts(target("PLAYER", "pl1"), byPlayer, byMedia).lastPostAt).toBe("2026-12-12T09:00:00.000Z");
    expect(withLastPosts(target("MEDIA", "ms1"), byPlayer, byMedia).lastPostAt).toBe("2026-12-11T09:00:00.000Z");
    expect(withLastPosts(target("STREAMER", "pl1"), byPlayer, byMedia).lastPostAt).toBeNull();
  });
});
