import { describe, it, expect } from "vitest";
import { parseChannelUrl, streamSlug } from "./streams";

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
