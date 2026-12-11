import { describe, expect, it } from "vitest";
import { postPlatform } from "./post-platform";

describe("postPlatform", () => {
  it("a TG post is from Telegram", () => expect(postPlatform({ origin: "TG", slug: "tg-1001234-55" })).toBe("telegram"));
  it("a post taken from X keeps the TG origin but has the tg-x- slug", () =>
    expect(postPlatform({ origin: "TG", slug: "tg-x-1866123456789012345" })).toBe("x"));
  it("news have no platform", () => {
    expect(postPlatform({ origin: "WEB", slug: "wsop-main-event" })).toBeNull();
    expect(postPlatform({ origin: "DATA", slug: "tg-x-lookalike" })).toBeNull();
  });
});
