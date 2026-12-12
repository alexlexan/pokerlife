// web/src/entities/follow/lib/follow-text.test.ts
import { describe, it, expect } from "vitest";
import type { FollowItem } from "@/types/api";
import { daysAgo, followEyebrow, followMeta } from "./follow-text";

const item = (o: Partial<FollowItem>): FollowItem => ({
  id: "s1", kind: "PLAYER", targetId: "pl1", slug: "ivan", nameEn: "Ivan", nameRu: null, avatarUrl: null, href: "/players/ivan",
  notify: true, live: null, platform: null, prizeTotal: null, lastPostAt: null, lastLiveAt: null, hasStream: false, ...o,
});
const now = Date.parse("2026-12-12T12:00:00Z");
const ctx = { now, timeZone: "Europe/Moscow", locale: "ru" };

describe("daysAgo (calendar days in the zone)", () => {
  it("counts days, not 24-hour spans", () => {
    expect(daysAgo("2026-12-12T08:00:00Z", now, "Europe/Moscow")).toBe(0);
    expect(daysAgo("2026-12-11T22:00:00Z", now, "Europe/Moscow")).toBe(0); // 01:00 on the 12th in Moscow
    expect(daysAgo("2026-12-11T20:00:00Z", now, "Europe/Moscow")).toBe(1); // 23:00 on the 11th
    expect(daysAgo("2026-12-09T12:00:00Z", now, "Europe/Moscow")).toBe(3);
  });
});

describe("followEyebrow", () => {
  it("kind line", () => {
    expect(followEyebrow(item({}))).toEqual({ key: "kind.player" });
    expect(followEyebrow(item({ hasStream: true }))).toEqual({ key: "kind.playerStreamer" });
    expect(followEyebrow(item({ kind: "STREAMER", platform: "TWITCH" }))).toEqual({ key: "kind.streamerOn", values: { platform: "Twitch" } });
    expect(followEyebrow(item({ kind: "STREAMER", platform: null }))).toEqual({ key: "kind.streamer" });
    expect(followEyebrow(item({ kind: "MEDIA" }))).toEqual({ key: "kind.media" });
  });
});

describe("followMeta", () => {
  it("player: prize and the newest post", () => {
    expect(followMeta(item({ prizeTotal: 1_800_000, lastPostAt: "2026-12-12T08:00:00Z" }), ctx)).toEqual([
      { key: "meta.prize", values: { amount: "$1.8M" } },
      { key: "meta.postToday" },
    ]);
  });
  it("live wins, with viewers when known", () => {
    expect(followMeta(item({ live: { viewers: 1240 }, prizeTotal: 5 }), ctx)).toEqual([{ key: "meta.liveViewers", values: { count: 1240 } }]);
    expect(followMeta(item({ kind: "STREAMER", live: { viewers: null } }), ctx)).toEqual([{ key: "meta.live" }]);
  });
  it("a bell that is off says so; a suggestion (no subscription) never does", () => {
    expect(followMeta(item({ notify: false, live: { viewers: 3 } }), ctx)).toEqual([{ key: "meta.notifyOff" }]);
    expect(followMeta(item({ id: null, notify: false, prizeTotal: 1_800_000 }), ctx)).toEqual([{ key: "meta.prize", values: { amount: "$1.8M" } }]);
  });
  it("streamer: when last live; nothing past 30 days or before mount", () => {
    expect(followMeta(item({ kind: "STREAMER", lastLiveAt: "2026-12-09T12:00:00Z" }), ctx)).toEqual([{ key: "meta.wasLiveDays", values: { count: 3 } }]);
    expect(followMeta(item({ kind: "STREAMER", lastLiveAt: "2026-12-11T12:00:00Z" }), ctx)).toEqual([{ key: "meta.wasLiveYesterday" }]);
    expect(followMeta(item({ kind: "STREAMER", lastLiveAt: "2026-10-01T12:00:00Z" }), ctx)).toEqual([]);
    expect(followMeta(item({ kind: "STREAMER", lastLiveAt: "2026-12-09T12:00:00Z" }), { ...ctx, now: null })).toEqual([]);
  });
  it("media: the newest post", () => {
    expect(followMeta(item({ kind: "MEDIA", lastPostAt: "2026-12-11T09:00:00Z" }), ctx)).toEqual([{ key: "meta.postYesterday" }]);
    expect(followMeta(item({ kind: "MEDIA", lastPostAt: "2026-12-05T09:00:00Z" }), ctx)).toEqual([{ key: "meta.postDays", values: { count: 7 } }]);
  });
});
