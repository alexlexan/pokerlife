import { describe, it, expect } from "vitest";
import { alsoLive, compareStreams, parseChannelUrl, parseLiveFilter, parseStreamBody, playerChannel, playerStreamOps, relatedTarget, streamSlug } from "./streams";

describe("parseChannelUrl", () => {
  it.each([
    ["https://www.twitch.tv/PokerStars", { platform: "TWITCH", channelId: "pokerstars" }],
    ["twitch.tv/tritonpoker/videos", { platform: "TWITCH", channelId: "tritonpoker" }],
    ["https://www.youtube.com/channel/UCabc123", { platform: "YOUTUBE", channelId: "UCabc123" }],
    ["https://youtube.com/@TritonPoker", { platform: "YOUTUBE", handle: "TritonPoker" }],
    ["https://www.youtube.com/@WSOP/streams", { platform: "YOUTUBE", handle: "WSOP" }],
  ])("%s", (url, expected) => expect(parseChannelUrl(url)).toEqual(expected));
  it("rejects other hosts", () => expect(() => parseChannelUrl("https://kick.com/x")).toThrow(/Twitch or YouTube/));
  it("rejects a youtube url without a channel", () => expect(() => parseChannelUrl("https://www.youtube.com/watch?v=abc")).toThrow(/channel/));
  it("rejects a twitch url without a login", () => expect(() => parseChannelUrl("https://www.twitch.tv/")).toThrow(/channel/));
});

describe("streamSlug", () => {
  it("is platform-prefixed latin", () => {
    expect(streamSlug("TWITCH", "PokerStars")).toBe("twitch-pokerstars");
    expect(streamSlug("YOUTUBE", "Triton Poker")).toBe("youtube-triton-poker");
  });
});

describe("playerChannel", () => {
  it.each([
    ["TWITCH", "https://www.twitch.tv/Spraggy", { platform: "TWITCH", channelId: "spraggy" }],
    ["TWITCH", "Spraggy", { platform: "TWITCH", channelId: "spraggy" }],
    ["YOUTUBE", "https://www.youtube.com/channel/UCxyz", { platform: "YOUTUBE", channelId: "UCxyz" }],
    ["YOUTUBE", "@Lex", { platform: "YOUTUBE", handle: "Lex" }],
    ["YOUTUBE", "https://youtube.com/@Lex/live", { platform: "YOUTUBE", handle: "Lex" }],
    ["YOUTUBE", "UCxyz", { platform: "YOUTUBE", channelId: "UCxyz" }],
  ] as const)("%s %s", (platform, value, expected) => expect(playerChannel(platform, value)).toEqual(expected));
  it("null for empty, junk or the other platform", () => {
    expect(playerChannel("TWITCH", null)).toBeNull();
    expect(playerChannel("TWITCH", "  ")).toBeNull();
    expect(playerChannel("TWITCH", "https://youtube.com/@Lex")).toBeNull();
    expect(playerChannel("YOUTUBE", "just words")).toBeNull();
  });
});

describe("playerStreamOps", () => {
  const s = (platform: "TWITCH" | "YOUTUBE", channelId: string, extra: Partial<{ handle: string | null; kind: "PLAYER" | "TOURNAMENT" | "STREAMER"; active: boolean }> = {}) =>
    ({ platform, channelId, handle: null, kind: "PLAYER" as const, active: true, ...extra });

  it("upserts both channels for a new player", () => {
    expect(playerStreamOps({ twitchChannel: "twitch.tv/Spraggy", youtubeChannel: "@Lex" }, [])).toEqual([
      { op: "upsert", platform: "TWITCH", channelId: "spraggy" },
      { op: "upsert", platform: "YOUTUBE", channelId: "handle:lex", handle: "Lex" },
    ]);
  });

  it("keeps a resolved YouTube channel matched by its handle", () => {
    const ops = playerStreamOps({ twitchChannel: null, youtubeChannel: "@Lex" }, [s("YOUTUBE", "UCresolved", { handle: "lex" })]);
    expect(ops).toEqual([{ op: "upsert", platform: "YOUTUBE", channelId: "UCresolved", handle: "Lex" }]);
  });

  it("deactivates the old PLAYER stream when the channel changed or was removed", () => {
    const ops = playerStreamOps({ twitchChannel: "newone", youtubeChannel: null }, [s("TWITCH", "oldone"), s("YOUTUBE", "UCold")]);
    expect(ops).toEqual([
      { op: "upsert", platform: "TWITCH", channelId: "newone" },
      { op: "deactivate", platform: "TWITCH", channelId: "oldone" },
      { op: "deactivate", platform: "YOUTUBE", channelId: "UCold" },
    ]);
  });

  it("never deactivates tournament/streamer channels or already inactive ones", () => {
    const ops = playerStreamOps({ twitchChannel: null, youtubeChannel: null }, [
      s("TWITCH", "wsop", { kind: "TOURNAMENT" }),
      s("TWITCH", "gone", { active: false }),
    ]);
    expect(ops).toEqual([]);
  });
});

describe("parseStreamBody", () => {
  const CDN = "https://life-ynoig.cdn.europe.novps.app/a.jpg";
  it("create: parses the url and maps displayName → channelName", () => {
    const r = parseStreamBody({ url: "https://www.youtube.com/@WSOP", kind: "TOURNAMENT", lang: "EN", displayName: "WSOP", avatarUrl: CDN, festivalSlug: "wsop-2026" }, "create");
    expect(r).toEqual({
      channel: { platform: "YOUTUBE", handle: "WSOP" },
      data: { kind: "TOURNAMENT", lang: "en", channelName: "WSOP", avatarUrl: CDN },
      festivalSlug: "wsop-2026",
    });
  });
  it("create: url and kind are required", () => {
    expect(parseStreamBody({ kind: "STREAMER" }, "create")).toEqual({ error: "url is required" });
    expect(parseStreamBody({ url: "twitch.tv/x1x" }, "create")).toEqual({ error: "kind is required" });
  });
  it("create: a bad url is a 400 message", () => {
    expect(parseStreamBody({ url: "https://kick.com/x", kind: "STREAMER" }, "create")).toEqual({ error: expect.stringMatching(/Twitch or YouTube/) });
  });
  it("PLAYER kind needs a player", () => {
    expect(parseStreamBody({ url: "twitch.tv/abc", kind: "PLAYER" }, "create")).toEqual({ error: "kind PLAYER needs playerSlug" });
  });
  it("rejects non-CDN avatars, bad kinds and bad languages", () => {
    expect(parseStreamBody({ avatarUrl: "https://static-cdn.jtvnw.net/x.png" }, "update")).toHaveProperty("error", expect.stringMatching(/media CDN/));
    expect(parseStreamBody({ kind: "NEWS" }, "update")).toHaveProperty("error", expect.stringMatching(/kind must be one of/));
    expect(parseStreamBody({ lang: "russian" }, "update")).toEqual({ error: "lang must be a 2-letter language code" });
  });
  it("update: url is not accepted, null clears player/festival, active toggles", () => {
    expect(parseStreamBody({ url: "twitch.tv/abc" }, "update")).toEqual({ error: "url cannot be changed: add the channel anew" });
    expect(parseStreamBody({ playerSlug: null, festivalSlug: null, active: false }, "update")).toEqual({
      data: { active: false }, playerSlug: null, festivalSlug: null,
    });
  });
});

describe("compareStreams", () => {
  const row = (slug: string, isLive: boolean, kind: "PLAYER" | "TOURNAMENT" | "STREAMER", viewerCount: number | null) =>
    ({ slug, isLive, kind, viewerCount, channelName: slug });
  it("live first, then tournament > player > streamer, then viewers desc", () => {
    const rows = [
      row("off-t", false, "TOURNAMENT", null),
      row("live-s-big", true, "STREAMER", 9000),
      row("live-p", true, "PLAYER", 10),
      row("live-t-small", true, "TOURNAMENT", 5),
      row("live-t-big", true, "TOURNAMENT", 500),
      row("live-t-null", true, "TOURNAMENT", null),
      row("off-s", false, "STREAMER", null),
      row("off-p", false, "PLAYER", null),
    ];
    expect([...rows].sort(compareStreams).map((r) => r.slug)).toEqual([
      "live-t-big", "live-t-small", "live-t-null", "live-p", "live-s-big", "off-t", "off-p", "off-s",
    ]);
  });
});

describe("parseLiveFilter", () => {
  it("true / false / anything else = no filter", () => {
    expect(parseLiveFilter("true")).toBe(true);
    expect(parseLiveFilter("false")).toBe(false);
    expect(parseLiveFilter(undefined)).toBeUndefined();
    expect(parseLiveFilter("yes")).toBeUndefined();
  });
});

describe("relatedTarget", () => {
  it("festival wins over player; none → null", () => {
    expect(relatedTarget({ festivalId: "f", playerId: "p" })).toEqual({ festivalId: "f" });
    expect(relatedTarget({ festivalId: null, playerId: "p" })).toEqual({ playerId: "p" });
    expect(relatedTarget({ festivalId: null, playerId: null })).toBeNull();
  });
});

describe("alsoLive", () => {
  it("other live streams in list order, at most 4", () => {
    const rows = ["a", "b", "c", "d", "e", "f"].map((slug, i) => ({ slug, isLive: i !== 2 }));
    expect(alsoLive(rows, "b").map((r) => r.slug)).toEqual(["a", "d", "e", "f"]);
    expect(alsoLive(rows, "a", 2).map((r) => r.slug)).toEqual(["b", "d"]);
  });
});
