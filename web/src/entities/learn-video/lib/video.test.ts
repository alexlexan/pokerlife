import { describe, expect, it } from "vitest";
import type { LearnVideoDetail } from "@/types/api";
import { activeChapter, authorLinkLabel, formatDuration, kindsOf, parseStart, qualities, startQuality } from "./video";
import { learnVideoLd } from "./json-ld";

const v: LearnVideoDetail = {
  slug: "ft", lang: "ru", langs: ["ru"], kind: "THEORY", title: "Финалка", description: "Текст", posterUrl: "https://cdn/p.jpg", durationSec: 3725,
  publishedAt: "2026-12-23T10:00:00.000Z", updatedAt: "2026-12-23T10:00:00.000Z", url1080: "https://cdn/1080.mp4", url720: "https://cdn/720.mp4",
  width: 1920, height: 1080, chapters: [{ t: 0, title: "Начало" }, { t: 60, title: "Баббл" }], links: [], authorName: null, authorLinks: [], festival: null, players: [], related: [],
};

it("formatDuration", () => expect([5, 65, 3725].map(formatDuration)).toEqual(["0:05", "1:05", "1:02:05"]));

describe("quality", () => {
  it("lists what exists, best first", () => {
    expect(qualities(v)).toEqual([{ name: "1080", url: v.url1080 }, { name: "720", url: v.url720 }]);
    expect(qualities({ url1080: null, url720: "u" })).toEqual([{ name: "720", url: "u" }]);
  });
  it("720p on a phone, the best on a desktop, the only one anywhere", () => {
    expect(startQuality(qualities(v), true)).toBe("1080");
    expect(startQuality(qualities(v), false)).toBe("720");
    expect(startQuality([{ name: "1080", url: "u" }], false)).toBe("1080");
  });
});

it("parseStart: whole seconds inside the video, else null", () => {
  expect(parseStart("?t=90", 100)).toBe(90);
  for (const s of ["", "?t=", "?t=-5", "?t=1.5", "?t=100", "?t=abc"]) expect(parseStart(s, 100)).toBeNull();
});

it("activeChapter", () => {
  expect([0, 59.9, 60, 3000].map((t) => activeChapter(v.chapters, t))).toEqual([0, 0, 1, 1]);
  expect(activeChapter([{ t: 10, title: "x" }], 5)).toBe(-1);
});

it("kindsOf: only kinds that have videos, in the fixed order", () => {
  expect(kindsOf([{ kind: "THEORY" }, { kind: "TOURNAMENT" }, { kind: "THEORY" }])).toEqual([{ kind: "TOURNAMENT", n: 1 }, { kind: "THEORY", n: 2 }]);
});

it("learnVideoLd: a VideoObject with chapters as clips", () => {
  const ld = learnVideoLd(v, "ru");
  expect(ld).toMatchObject({ "@type": "VideoObject", duration: "PT1H2M5S", contentUrl: v.url1080, uploadDate: v.publishedAt, thumbnailUrl: [v.posterUrl] });
  expect(ld.hasPart).toMatchObject([{ startOffset: 0, endOffset: 60 }, { startOffset: 60, endOffset: 3725 }]);
  expect(ld.hasPart![1].url).toMatch(/\/ru\/learn\/videos\/ft\?t=60$/);
});

it("authorLinkLabel: a known site by name, another by its domain", () => {
  expect(["https://t.me/a", "https://www.youtube.com/@a", "https://m.twitch.tv/a", "https://www.example.com/a"].map(authorLinkLabel))
    .toEqual(["Telegram", "YouTube", "Twitch", "example.com"]);
});

it("learnVideoLd names the author with their pages, or nobody", () => {
  expect(learnVideoLd(v, "ru")).not.toHaveProperty("author");
  expect(learnVideoLd({ ...v, authorName: "Автор", authorLinks: ["https://t.me/a"] }, "ru"))
    .toMatchObject({ author: { "@type": "Person", name: "Автор", sameAs: ["https://t.me/a"] } });
});
