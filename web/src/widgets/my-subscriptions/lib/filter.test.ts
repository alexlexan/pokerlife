// web/src/widgets/my-subscriptions/lib/filter.test.ts
import { describe, it, expect } from "vitest";
import type { FollowItem } from "@/types/api";
import { filterFollows, hiddenMore, kindCounts, searchKey } from "./filter";

const f = (kind: FollowItem["kind"], nameEn: string, nameRu: string | null = null): FollowItem => ({
  id: nameEn, kind, targetId: nameEn, slug: nameEn, nameEn, nameRu, avatarUrl: null, href: null, notify: true,
  live: null, platform: null, prizeTotal: null, lastPostAt: null, lastLiveAt: null, hasStream: false,
});
const items = [f("PLAYER", "Ivan Petrov", "Иван Петров"), f("PLAYER", "Fedor Kholz", "Фёдор Хольц"), f("STREAMER", "Lex Veldhuis"), f("MEDIA", "PokerNews")];
const names = (xs: FollowItem[]) => xs.map((x) => x.nameEn);

describe("my subscriptions filter", () => {
  it("counts by kind", () => {
    expect(kindCounts(items)).toEqual({ ALL: 4, PLAYER: 2, STREAMER: 1, MEDIA: 1 });
  });
  it("filters by kind", () => {
    expect(names(filterFollows(items, "STREAMER", ""))).toEqual(["Lex Veldhuis"]);
    expect(filterFollows(items, "ALL", "")).toHaveLength(4);
  });
  it("searches both names, any case, ё = е", () => {
    expect(names(filterFollows(items, "ALL", "федор"))).toEqual(["Fedor Kholz"]);
    expect(names(filterFollows(items, "ALL", "  POKER "))).toEqual(["PokerNews"]);
    expect(names(filterFollows(items, "PLAYER", "иван"))).toEqual(["Ivan Petrov"]);
    expect(filterFollows(items, "MEDIA", "иван")).toEqual([]);
    expect(searchKey(" Ёжик ")).toBe("ежик");
  });
  it("how many cards wait behind «Показать ещё» (6 on mobile, 10 from lg)", () => {
    expect(hiddenMore(14)).toEqual({ mobile: 8, desktop: 4 });
    expect(hiddenMore(8)).toEqual({ mobile: 2, desktop: 0 });
    expect(hiddenMore(5)).toEqual({ mobile: 0, desktop: 0 });
  });
});
