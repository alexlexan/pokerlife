import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { parseFeedVideoIds, liveStatus, resolveHandles, latestVideoIds, youtubeConfigured } from "./youtube";

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

const FEED = `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015">
${["v1", "v2", "v3", "v4", "v5", "v6", "v7"].map((id) => `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><title>T ${id}</title></entry>`).join("\n")}
</feed>`;

describe("parseFeedVideoIds", () => {
  it("takes the first 5 entries' video ids", () => expect(parseFeedVideoIds(FEED)).toEqual(["v1", "v2", "v3", "v4", "v5"]));
  it("empty feed → []", () => expect(parseFeedVideoIds("<feed></feed>")).toEqual([]));
});

describe("youtube API (mocked fetch)", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("YOUTUBE_API_KEY", "k");
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("youtubeConfigured follows the key", () => {
    expect(youtubeConfigured()).toBe(true);
    vi.stubEnv("YOUTUBE_API_KEY", "");
    expect(youtubeConfigured()).toBe(false);
  });

  it("latestVideoIds reads the channel RSS feed", async () => {
    fetchMock.mockResolvedValueOnce(new Response(FEED, { status: 200 }));
    expect(await latestVideoIds("UCx")).toEqual(["v1", "v2", "v3", "v4", "v5"]);
    expect(fetchMock.mock.calls[0][0]).toBe("https://www.youtube.com/feeds/videos.xml?channel_id=UCx");
  });

  it("liveStatus maps live / upcoming / none and batches 50 ids per call", async () => {
    const ids = Array.from({ length: 60 }, (_, i) => `id${i}`);
    fetchMock.mockImplementation(async () => json({
      items: [
        {
          id: "id0",
          snippet: { channelId: "UCa", title: "Final table", liveBroadcastContent: "live", thumbnails: { high: { url: "https://i.ytimg.com/vi/id0/hqdefault_live.jpg" } } },
          liveStreamingDetails: { actualStartTime: "2026-12-01T10:00:00Z", concurrentViewers: "1234" },
        },
        { id: "id1", snippet: { channelId: "UCa", title: "Tomorrow", liveBroadcastContent: "upcoming", thumbnails: {} }, liveStreamingDetails: { scheduledStartTime: "2026-12-02T10:00:00Z" } },
        { id: "id2", snippet: { channelId: "UCb", title: "Old VOD", liveBroadcastContent: "none", thumbnails: {} } },
      ],
    }));
    const { videos, units } = await liveStatus(ids);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(units).toBe(2);
    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.searchParams.get("part")).toBe("snippet,liveStreamingDetails");
    expect(url.searchParams.get("id")!.split(",")).toHaveLength(50);
    expect(videos.get("id0")).toEqual({
      videoId: "id0", channelId: "UCa", status: "live", title: "Final table", viewerCount: 1234,
      startedAt: new Date("2026-12-01T10:00:00Z"), thumbnailUrl: "https://i.ytimg.com/vi/id0/hqdefault_live.jpg",
    });
    expect(videos.get("id1")?.status).toBe("upcoming");
    expect(videos.get("id2")?.status).toBe("none");
  });

  it("liveStatus with no ids makes no call", async () => {
    expect(await liveStatus([])).toEqual({ videos: new Map(), units: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("resolveHandles → channel id, title, avatar (1 call per handle)", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ items: [{ id: "UCwsop", snippet: { title: "WSOP", thumbnails: { high: { url: "https://yt3.ggpht.com/a.jpg" } } } }] }))
      .mockResolvedValueOnce(json({ items: [] }));
    const r = await resolveHandles(["WSOP", "nobody"]);
    expect(r).toEqual({ WSOP: { channelId: "UCwsop", title: "WSOP", avatarUrl: "https://yt3.ggpht.com/a.jpg" } });
    expect(new URL(fetchMock.mock.calls[0][0] as string).searchParams.get("forHandle")).toBe("@WSOP");
  });

  it("throws on an API error", async () => {
    fetchMock.mockResolvedValueOnce(new Response("quota", { status: 403 }));
    await expect(liveStatus(["a"])).rejects.toThrow(/403/);
  });
});
