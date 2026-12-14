import { describe, expect, it } from "vitest";
import { idGreater, skipReason, tweetMedia, tweetText, type XTweet } from "./tweet";

describe("tweetText", () => {
  it("expands links, drops links to its own media, decodes entities", () => {
    const t: XTweet = {
      id: "1",
      text: "Final table set &amp; ready https://t.co/abc https://t.co/pic",
      entities: {
        urls: [
          { start: 27, end: 50, url: "https://t.co/abc", expanded_url: "https://www.pokernews.com/news/x.htm" },
          { start: 51, end: 74, url: "https://t.co/pic", expanded_url: "https://x.com/WSOP/status/1/photo/1", display_url: "pic.x.com/pic", media_key: "3_1" },
        ],
      },
    };
    expect(tweetText(t)).toBe("Final table set & ready https://www.pokernews.com/news/x.htm");
  });
  it("prefers the full text of long posts", () => {
    expect(tweetText({ id: "1", text: "cut…", note_tweet: { text: "the whole long story" } })).toBe("the whole long story");
  });
});

describe("tweetMedia", () => {
  it("takes photos and the best MP4 of videos/GIFs, the smaller MP4s as fallbacks", () => {
    const t: XTweet = { id: "1", text: "", attachments: { media_keys: ["a", "b", "c"] } };
    const media = [
      { media_key: "a", type: "photo", url: "https://pbs.twimg.com/media/a.jpg" },
      { media_key: "b", type: "video", variants: [
        { content_type: "application/x-mpegURL", url: "https://video.twimg.com/b.m3u8" },
        { content_type: "video/mp4", bit_rate: 832000, url: "https://video.twimg.com/b-low.mp4" },
        { content_type: "video/mp4", bit_rate: 2176000, url: "https://video.twimg.com/b-high.mp4" },
      ] },
    ];
    expect(tweetMedia(t, media)).toEqual([
      { url: "https://pbs.twimg.com/media/a.jpg", kind: "photo" },
      { url: "https://video.twimg.com/b-high.mp4", kind: "video", alt: ["https://video.twimg.com/b-low.mp4"] },
    ]);
  });
});

describe("skipReason", () => {
  it("drops bare links and short chatter without media", () => {
    expect(skipReason("https://example.com", 0)).toBe("empty");
    expect(skipReason("@phil gl!", 0)).toBe("too short");
    expect(skipReason("gg", 1)).toBeNull();
    expect(skipReason("Just bagged a big stack on Day 2 of the Main Event", 0)).toBeNull();
  });
});

it("compares snowflake ids beyond Number precision", () => {
  expect(idGreater("1866123456789012346", "1866123456789012345")).toBe(true);
  expect(idGreater("999", "1000")).toBe(false);
});
