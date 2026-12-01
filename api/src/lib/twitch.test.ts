import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { checkTwitchLive, twitchUsers, twitchConfigured, resetTwitchToken } from "./twitch";

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

describe("twitch (mocked fetch)", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("TWITCH_CLIENT_ID", "id");
    vi.stubEnv("TWITCH_CLIENT_SECRET", "secret");
    fetchMock.mockReset();
    resetTwitchToken();
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith("https://id.twitch.tv/")) return json({ access_token: "tok", expires_in: 3600 });
      if (url.includes("/helix/streams")) {
        const logins = new URL(url).searchParams.getAll("user_login");
        return json({
          data: logins.includes("live1")
            ? [{ user_login: "Live1", title: "Day 2", viewer_count: 42, started_at: "2026-12-01T09:00:00Z", thumbnail_url: "https://static-cdn.jtvnw.net/previews-ttv/live_user_live1-{width}x{height}.jpg" }]
            : [],
        });
      }
      if (url.includes("/helix/users")) {
        const logins = new URL(url).searchParams.getAll("login");
        return json({ data: logins.map((l) => ({ login: l, display_name: l.toUpperCase(), profile_image_url: `https://static-cdn.jtvnw.net/u/${l}.png` })) });
      }
      throw new Error("unexpected " + url);
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("twitchConfigured needs both keys", () => {
    expect(twitchConfigured()).toBe(true);
    vi.stubEnv("TWITCH_CLIENT_SECRET", "");
    expect(twitchConfigured()).toBe(false);
  });

  it("maps a live stream: startedAt, 640x360 thumbnail", async () => {
    const [live, off] = await checkTwitchLive(["live1", "off1"]);
    expect(live).toEqual({
      channelId: "live1", isLive: true, title: "Day 2", viewerCount: 42, startedAt: new Date("2026-12-01T09:00:00Z"),
      thumbnailUrl: "https://static-cdn.jtvnw.net/previews-ttv/live_user_live1-640x360.jpg",
    });
    expect(off).toEqual({ channelId: "off1", isLive: false, title: null, viewerCount: null, startedAt: null, thumbnailUrl: null });
  });

  it("batches 100 logins per call (120 channels → 2 calls) and reuses the token", async () => {
    const logins = Array.from({ length: 120 }, (_, i) => `ch${i}`);
    const res = await checkTwitchLive(logins);
    expect(res).toHaveLength(120);
    const urls = fetchMock.mock.calls.map((c) => c[0] as string);
    expect(urls.filter((u) => u.includes("/helix/streams"))).toHaveLength(2);
    expect(urls.filter((u) => u.startsWith("https://id.twitch.tv/"))).toHaveLength(1);
  });

  it("twitchUsers → display name + avatar per login, 100 per call", async () => {
    const logins = Array.from({ length: 150 }, (_, i) => `u${i}`);
    const users = await twitchUsers(logins);
    expect(users.get("u7")).toEqual({ displayName: "U7", avatarUrl: "https://static-cdn.jtvnw.net/u/u7.png" });
    expect(fetchMock.mock.calls.filter((c) => (c[0] as string).includes("/helix/users"))).toHaveLength(2);
  });

  it("without keys: throws instead of calling Twitch", async () => {
    vi.stubEnv("TWITCH_CLIENT_ID", "");
    await expect(checkTwitchLive(["a"])).rejects.toThrow(/not configured/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
