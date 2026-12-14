import { describe, it, expect } from "vitest";
import { dayKey, storyDay, groupStories, mergeSeen } from "./stories";
import type { Story } from "@/types/api";

const TZ = "UTC";
const story = (id: string, date: string, slug: string | null, channel = "ch"): Story => ({
  id,
  s3Url: `https://x/${id}.mp4`,
  duration: 10,
  date,
  createdAt: date,
  tgChannelUsername: channel,
  player: slug ? { slug, nameEn: slug, nameRu: null, photoUrl: null } : null,
});

describe("dayKey", () => {
  it("formats the calendar day in the given time zone", () => {
    expect(dayKey("2026-11-30T23:30:00Z", "UTC")).toBe("2026-11-30");
    expect(dayKey("2026-11-30T23:30:00Z", "Europe/Moscow")).toBe("2026-12-01");
  });
});

describe("storyDay", () => {
  const now = Date.parse("2026-11-30T12:00:00Z");
  it("detects today and yesterday", () => {
    expect(storyDay("2026-11-30", now, TZ).kind).toBe("today");
    expect(storyDay("2026-11-29", now, TZ).kind).toBe("yesterday");
  });
  it("returns a date for older days", () => {
    const d = storyDay("2026-11-28", now, TZ);
    expect(d.kind).toBe("date");
    expect(d.date.toISOString().slice(0, 10)).toBe("2026-11-28");
  });
});

describe("groupStories", () => {
  const list = [
    story("a5", "2026-11-30T11:00:00Z", "vetrov"),
    story("b1", "2026-11-30T10:30:00Z", "lebedev"),
    story("a4", "2026-11-30T10:00:00Z", "vetrov"),
    story("a3", "2026-11-29T20:00:00Z", "vetrov"),
    story("n1", "2026-11-29T09:00:00Z", null, "pokerlife_news"),
  ];

  it("groups by source and day, stories ascending inside a group", () => {
    const groups = groupStories(list, new Set(), TZ);
    expect(groups.map((g) => [g.source, g.day, g.stories.map((s) => s.id)])).toEqual([
      ["vetrov", "2026-11-30", ["a4", "a5"]],
      ["lebedev", "2026-11-30", ["b1"]],
      ["vetrov", "2026-11-29", ["a3"]],
      ["pokerlife_news", "2026-11-29", ["n1"]],
    ]);
  });

  it("opens a group at its first story not watched yet", () => {
    const groups = groupStories(list, new Set(), TZ);
    const g = groups.find((x) => x.stories.length > 1)!;
    expect(g.resumeAt).toBe(0);
    const half = groupStories(list, new Set([g.stories[0].id]), TZ).find((x) => x.key === g.key)!;
    expect(half.resumeAt).toBe(1);
    const all = groupStories(list, new Set(g.stories.map((s) => s.id)), TZ).find((x) => x.key === g.key)!;
    expect(all.resumeAt).toBe(0);
  });
  it("puts fully seen groups last and keeps partially seen ones unseen", () => {
    const groups = groupStories(list, new Set(["b1", "a4"]), TZ);
    expect(groups.map((g) => [g.key, g.seen])).toEqual([
      ["vetrov:2026-11-30", false],
      ["vetrov:2026-11-29", false],
      ["pokerlife_news:2026-11-29", false],
      ["lebedev:2026-11-30", true],
    ]);
  });
});

describe("mergeSeen", () => {
  it("appends without duplicates and keeps only the newest ids", () => {
    expect(mergeSeen(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
    expect(mergeSeen(["a", "b", "c"], ["d"], 3)).toEqual(["b", "c", "d"]);
  });
});
