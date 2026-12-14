import { describe, it, expect } from "vitest";
import { isNewsFeedPost } from "./news-feed";

const player = { id: "p", slug: "ivan", nameEn: "Ivan", nameRu: "Иван", photoUrl: null };

describe("isNewsFeedPost (mirrors the API's NEWS_FEED_WHERE)", () => {
  it("our articles and data posts, with or without a player", () => {
    expect(isNewsFeedPost({ origin: "WEB", slug: "a", player: null })).toBe(true);
    expect(isNewsFeedPost({ origin: "DATA", slug: "b", player })).toBe(true);
  });
  it("no TG/X post: players' and media channels and X posts are the «Лента» strip", () => {
    expect(isNewsFeedPost({ origin: "TG", slug: "tg-pokernews-12", player: null })).toBe(false);
    expect(isNewsFeedPost({ origin: "TG", slug: "tg-ivan-5", player })).toBe(false);
    expect(isNewsFeedPost({ origin: "TG", slug: "tg-x-2131962316875076018", player: null })).toBe(false);
  });
});
