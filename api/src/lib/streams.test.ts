import { describe, it, expect } from "vitest";
import { parseChannelUrl, playerChannel, playerStreamOps, streamSlug } from "./streams";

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
