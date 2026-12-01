import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("../lib/prisma", () => ({ prisma: {} }));
import { liveData, pickYoutubeLive, platformReady } from "./streams-cron";
import type { YoutubeVideoStatus } from "../lib/youtube";

const v = (videoId: string, channelId: string, status: YoutubeVideoStatus["status"], viewerCount: number | null = null): YoutubeVideoStatus =>
  ({ videoId, channelId, status, title: videoId, viewerCount, startedAt: null, thumbnailUrl: null });

describe("liveData", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  it("offline clears videoId, viewers and startedAt but keeps title/thumbnail", () => {
    expect(liveData(null, now)).toEqual({ isLive: false, videoId: null, viewerCount: null, startedAt: null, lastChecked: now });
  });
  it("live writes every field", () => {
    const live = { title: "T", viewerCount: 5, thumbnailUrl: "x", videoId: "v", startedAt: now };
    expect(liveData(live, now)).toEqual({ isLive: true, ...live, lastChecked: now });
  });
});

describe("pickYoutubeLive", () => {
  it("picks the live video with most viewers; ignores upcoming, VODs and other channels' videos", () => {
    const feeds = new Map([["UCa", ["a1", "a2", "a3"]], ["UCb", ["b1"]], ["UCc", ["x1"]]]);
    const videos = new Map([
      ["a1", v("a1", "UCa", "live", 10)], ["a2", v("a2", "UCa", "live", 99)], ["a3", v("a3", "UCa", "upcoming")],
      ["b1", v("b1", "UCb", "none")], ["x1", v("x1", "UCother", "live", 5)],
    ]);
    const live = pickYoutubeLive(feeds, videos);
    expect([...live.keys()]).toEqual(["UCa"]);
    expect(live.get("UCa")!.videoId).toBe("a2");
  });
});

describe("platformReady", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("missing keys → false with a single warning per platform", () => {
    vi.stubEnv("YOUTUBE_API_KEY", "");
    vi.stubEnv("TWITCH_CLIENT_ID", "");
    const warn = vi.fn();
    expect(platformReady("YOUTUBE", warn)).toBe(false);
    expect(platformReady("YOUTUBE", warn)).toBe(false);
    expect(platformReady("TWITCH", warn)).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
    vi.stubEnv("YOUTUBE_API_KEY", "k");
    expect(platformReady("YOUTUBE", warn)).toBe(true);
  });
});
