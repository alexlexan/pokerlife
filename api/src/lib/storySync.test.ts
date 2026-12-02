import { describe, it, expect } from "vitest";
import { parseStorySync } from "./storySync";

const body = { tgMessageId: "42", tgChannelUsername: " @Inner_Poker ", s3Url: "https://s3/x.mp4", duration: 12, date: "2026-11-30T10:00:00Z" };

describe("parseStorySync", () => {
  it("normalizes the channel username for the player lookup and the upsert key", () => {
    expect(parseStorySync(body)).toEqual({
      tgMessageId: "42",
      tgChannelUsername: "inner_poker",
      s3Url: "https://s3/x.mp4",
      duration: 12,
      date: new Date("2026-11-30T10:00:00Z"),
    });
  });

  it("defaults a missing duration to null", () => {
    expect(parseStorySync({ ...body, duration: undefined })?.duration).toBeNull();
  });

  it("rejects missing fields, an empty channel and a bad date", () => {
    expect(parseStorySync(undefined)).toBeNull();
    expect(parseStorySync({ ...body, tgMessageId: "" })).toBeNull();
    expect(parseStorySync({ ...body, tgChannelUsername: "@" })).toBeNull();
    expect(parseStorySync({ ...body, s3Url: undefined })).toBeNull();
    expect(parseStorySync({ ...body, date: "not a date" })).toBeNull();
  });
});
