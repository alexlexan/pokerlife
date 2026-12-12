import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ db: {} as unknown, notifyStreamsLive: vi.fn(async (_e: unknown) => {}) }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../lib/notify/detectors", () => ({ notifyStreamsLive: h.notifyStreamsLive }));
import { checkStreams, liveData, pickYoutubeLive, platformReady, staleLiveWhere, startStreamsCron, stopStreamsCron, streamsCronEnabled } from "./streams-cron";
import type { YoutubeVideoStatus } from "../lib/youtube";
import { resetTwitchToken } from "../lib/twitch";
import { streamNote } from "../lib/streams";
import { fakeStreamDb } from "../../test/fakeStreamDb";

const v = (videoId: string, channelId: string, status: YoutubeVideoStatus["status"], viewerCount: number | null = null): YoutubeVideoStatus =>
  ({ videoId, channelId, status, title: videoId, viewerCount, startedAt: null, thumbnailUrl: null });

describe("liveData", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  it("offline clears videoId, viewers and startedAt but keeps title/thumbnail and the last live time", () => {
    expect(liveData(null, now)).toEqual({ isLive: false, videoId: null, viewerCount: null, startedAt: null, lastChecked: now });
    expect(liveData(null, now)).not.toHaveProperty("lastLiveAt");
  });
  it("live writes every field and the last live time", () => {
    const live = { title: "T", viewerCount: 5, thumbnailUrl: "x", videoId: "v", startedAt: now };
    expect(liveData(live, now)).toEqual({ isLive: true, ...live, lastChecked: now, lastLiveAt: now });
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

describe("streamsCronEnabled", () => {
  it("on by default; off | false | 0 | no disable it", () => {
    for (const v of [undefined, "", "on", "1", "true"]) expect(streamsCronEnabled(v)).toBe(true);
    for (const v of ["off", "OFF", "false", "0", "no", " off "]) expect(streamsCronEnabled(v)).toBe(false);
  });
});

describe("staleLiveWhere", () => {
  it("live rows not confirmed for 10 min", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    expect(staleLiveWhere(now)).toEqual({ isLive: true, lastChecked: { lt: new Date("2026-12-01T11:50:00Z") } });
  });
});

describe("checkStreams (in-memory db, mocked fetch)", () => {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
  const fetchMock = vi.fn();
  const calls = () => fetchMock.mock.calls.map((c) => c[0] as string);
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);
  let routes: Record<string, (url: URL) => Response | Promise<Response>>;

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("YOUTUBE_API_KEY", "k");
    vi.stubEnv("TWITCH_CLIENT_ID", "id");
    vi.stubEnv("TWITCH_CLIENT_SECRET", "secret");
    resetTwitchToken();
    fetchMock.mockReset();
    routes = {};
    fetchMock.mockImplementation(async (raw: string) => {
      const url = new URL(raw);
      const key = Object.keys(routes).find((k) => (url.host + url.pathname).startsWith(k));
      if (!key) throw new Error("unexpected fetch " + raw);
      return routes[key](url);
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("a YouTube handle that does not exist is marked and not looked up again within 24 h", async () => {
    const db = fakeStreamDb([{ id: "H", channelId: "handle:nobody", handle: "nobody", channelName: "nobody" }]);
    h.db = db;
    routes["www.googleapis.com/youtube/v3/channels"] = () => json({ items: [] });
    await checkStreams();
    expect(db.rows[0].lastChecked).toBeInstanceOf(Date);
    expect(streamNote(db.rows[0])).toMatch(/handle not found/);
    expect(calls().filter((u) => u.includes("forHandle"))).toHaveLength(1);

    await checkStreams();
    expect(calls().filter((u) => u.includes("forHandle"))).toHaveLength(1);

    db.rows[0].lastChecked = new Date(Date.now() - 25 * 3600_000);
    await checkStreams();
    expect(calls().filter((u) => u.includes("forHandle"))).toHaveLength(2);
  });

  it("a failed handle lookup is not a miss: retried next run", async () => {
    const db = fakeStreamDb([{ id: "H", channelId: "handle:flaky", handle: "flaky" }]);
    h.db = db;
    routes["www.googleapis.com/youtube/v3/channels"] = () => new Response("", { status: 500 });
    await checkStreams();
    expect(db.rows[0].lastChecked).toBeNull();
  });

  it("@handle resolving to an already tracked UC… row: links are merged into it and the handle row is deleted", async () => {
    const db = fakeStreamDb([
      { id: "U", kind: "STREAMER", channelId: "UClex", channelName: "Lex", avatarUrl: "https://a", handle: null, lang: "en" },
      { id: "H", kind: "PLAYER", channelId: "handle:lex", handle: "Lex", channelName: "Lex", playerId: "p1" },
    ]);
    h.db = db;
    routes["www.googleapis.com/youtube/v3/channels"] = () => json({ items: [{ id: "UClex", snippet: { title: "Lex", customUrl: "@lex" } }] });
    routes["www.youtube.com/feeds/videos.xml"] = () => new Response("<feed></feed>");
    await checkStreams();
    expect(db.rows.map((r) => r.id)).toEqual(["U"]);
    // handle: "Lex" from the merge, then (same run, the row had none) the channel's own customUrl
    expect(db.rows[0]).toMatchObject({ kind: "STREAMER", playerId: "p1", handle: "lex", lang: "en", active: true, isLive: false });
  });

  it("a UC… row without a handle gets snippet.customUrl as its handle", async () => {
    const db = fakeStreamDb([{ id: "U", channelId: "UCt", avatarUrl: null, handle: null }]);
    h.db = db;
    routes["www.googleapis.com/youtube/v3/channels"] = () =>
      json({ items: [{ id: "UCt", snippet: { title: "Triton", customUrl: "@TritonPoker", thumbnails: { high: { url: "https://yt3/a.jpg" } } } }] });
    routes["www.youtube.com/feeds/videos.xml"] = () => new Response("<feed></feed>");
    await checkStreams();
    expect(db.rows[0]).toMatchObject({ handle: "TritonPoker", avatarUrl: "https://yt3/a.jpg" });
  });

  it("a failing platform: its live flags older than 10 min are switched off; fresh ones stay", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "");
    const db = fakeStreamDb([
      { id: "old", platform: "TWITCH", channelId: "old", avatarUrl: "x", isLive: true, viewerCount: 10, lastChecked: minutesAgo(20) },
      { id: "new", platform: "TWITCH", channelId: "new", avatarUrl: "x", isLive: true, viewerCount: 10, lastChecked: minutesAgo(4) },
    ]);
    h.db = db;
    routes["id.twitch.tv/oauth2/token"] = () => json({ access_token: "t", expires_in: 3600 });
    routes["api.twitch.tv/helix/streams"] = () => new Response("", { status: 503 });
    await checkStreams();
    expect(db.rows.find((r) => r.id === "old")).toMatchObject({ isLive: false, viewerCount: null });
    expect(db.rows.find((r) => r.id === "new")).toMatchObject({ isLive: true, viewerCount: 10 });
    expect(console.error).toHaveBeenCalled();
  });

  it("offline → live is handed to the notifier with the previous lastLiveAt; a channel already live is not", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "");
    const before = minutesAgo(90);
    const db = fakeStreamDb([
      { id: "a", platform: "TWITCH", channelId: "a", avatarUrl: "x", isLive: false, lastLiveAt: before },
      { id: "b", platform: "TWITCH", channelId: "b", avatarUrl: "x", isLive: true, lastChecked: minutesAgo(3) },
      { id: "c", platform: "TWITCH", channelId: "c", avatarUrl: "x", isLive: false },
    ]);
    h.db = db;
    h.notifyStreamsLive.mockClear();
    routes["id.twitch.tv/oauth2/token"] = () => json({ access_token: "t", expires_in: 3600 });
    const live = (login: string) => ({ user_login: login, type: "live", title: "T", viewer_count: 5, thumbnail_url: "", started_at: new Date().toISOString() });
    routes["api.twitch.tv/helix/streams"] = () => json({ data: [live("a"), live("b")] });
    await checkStreams();
    expect(db.rows.find((r) => r.id === "a")).toMatchObject({ isLive: true });
    expect(h.notifyStreamsLive).toHaveBeenCalledTimes(1);
    expect(h.notifyStreamsLive.mock.calls[0][0]).toEqual([{ id: "a", prevLastLiveAt: before }]);
  });

  it("a failing notifier never breaks the checker", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "");
    const db = fakeStreamDb([{ id: "a", platform: "TWITCH", channelId: "a", avatarUrl: "x" }]);
    h.db = db;
    h.notifyStreamsLive.mockRejectedValueOnce(new Error("outbox down"));
    routes["id.twitch.tv/oauth2/token"] = () => json({ access_token: "t", expires_in: 3600 });
    routes["api.twitch.tv/helix/streams"] = () =>
      json({ data: [{ user_login: "a", type: "live", title: "T", viewer_count: 5, thumbnail_url: "", started_at: new Date().toISOString() }] });
    await expect(checkStreams()).resolves.toBeUndefined();
    expect(db.rows[0]).toMatchObject({ isLive: true });
    expect(console.error).toHaveBeenCalledWith("[streams] notify failed:", expect.any(Error));
  });

  it("Twitch logins missing from the users response: one warning per run", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "");
    const db = fakeStreamDb([
      { platform: "TWITCH", channelId: "ghost1" }, { platform: "TWITCH", channelId: "ghost2" }, { platform: "TWITCH", channelId: "real" },
    ]);
    h.db = db;
    routes["id.twitch.tv/oauth2/token"] = () => json({ access_token: "t", expires_in: 3600 });
    routes["api.twitch.tv/helix/streams"] = () => json({ data: [] });
    routes["api.twitch.tv/helix/users"] = () => json({ data: [{ login: "real", display_name: "Real", profile_image_url: "https://a" }] });
    await checkStreams();
    const warns = vi.mocked(console.warn).mock.calls.map((c) => String(c[0])).filter((m) => m.includes("no such user"));
    expect(warns).toEqual(["[streams] twitch: no such user(s): ghost1, ghost2 — check the channel links"]);
  });
});

describe("stopStreamsCron", () => {
  it("waits for the running tick before resolving", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let finished = false;
    h.db = {
      stream: {
        findMany: async () => {
          await gate;
          finished = true;
          return [];
        },
        updateMany: async () => ({ count: 0 }),
      },
    };
    vi.spyOn(console, "log").mockImplementation(() => {});
    startStreamsCron(); // runs a first tick at once
    const stopped = stopStreamsCron();
    let resolved = false;
    void stopped.then(() => (resolved = true));
    await new Promise((r) => setTimeout(r, 10));
    expect(resolved).toBe(false);
    release();
    await stopped;
    expect(finished).toBe(true);
  });
});
