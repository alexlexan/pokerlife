import { describe, expect, it } from "vitest";
import type { FollowItem } from "@/types/api";
import { rowMeta, testResultLine } from "./notify-text";

const NOW = Date.parse("2026-12-12T12:00:00Z");
const ctx = { now: NOW, timeZone: "Europe/Moscow" };

const item = (over: Partial<FollowItem> = {}): FollowItem => ({
  id: "sub1",
  kind: "PLAYER",
  targetId: "p1",
  slug: "p",
  nameEn: "P",
  nameRu: null,
  avatarUrl: null,
  href: "/players/p",
  notify: true,
  live: null,
  platform: null,
  prizeTotal: null,
  lastPostAt: null,
  lastLiveAt: null,
  hasStream: false,
  ...over,
});

describe("rowMeta", () => {
  it("streams: platform · live now", () => {
    expect(rowMeta(item({ platform: "TWITCH", live: { viewers: 10 } }), "streams", ctx)).toEqual([
      { key: "meta.platform", values: { platform: "Twitch" } },
      { key: "meta.liveNow" },
    ]);
  });

  it("streams: platform · was live N days ago", () => {
    expect(rowMeta(item({ kind: "STREAMER", platform: "YOUTUBE", lastLiveAt: "2026-12-10T12:00:00Z" }), "streams", ctx)).toEqual([
      { key: "meta.platform", values: { platform: "YouTube" } },
      { key: "meta.wasLiveDays", values: { count: 2 } },
    ]);
  });

  it("a bell that is off wins over live", () => {
    expect(rowMeta(item({ platform: "TWITCH", live: { viewers: null }, notify: false }), "streams", ctx)[1]).toEqual({
      key: "meta.notifyOff",
    });
  });

  it("news: kind · newest post; media", () => {
    expect(rowMeta(item({ lastPostAt: "2026-12-11T15:00:00Z", platform: "TWITCH" }), "news", ctx)).toEqual([
      { key: "meta.player" },
      { key: "meta.postYesterday" },
    ]);
    expect(rowMeta(item({ kind: "MEDIA", lastPostAt: "2026-12-12T08:00:00Z" }), "news", ctx)).toEqual([
      { key: "meta.media" },
      { key: "meta.postToday" },
    ]);
  });

  it("only the head when nothing recent or before mount", () => {
    expect(rowMeta(item({ lastPostAt: "2026-10-01T00:00:00Z" }), "news", ctx)).toEqual([{ key: "meta.player" }]);
    expect(rowMeta(item({ lastPostAt: "2026-12-12T08:00:00Z" }), "news", { ...ctx, now: null })).toEqual([{ key: "meta.player" }]);
    expect(rowMeta(item({ kind: "STREAMER" }), "streams", ctx)).toEqual([{ key: "meta.streamer" }]);
  });
});

describe("testResultLine", () => {
  const dict: Record<string, string> = {
    "test.telegram": "Telegram",
    "test.push": "Браузер",
    "test.result.ok": "отправлено",
    "test.result.off": "выключено",
    "test.result.blocked": "заблокировано",
    "test.result.error": "ошибка",
  };
  const t = (k: string) => dict[k] ?? k;

  it("joins both channels", () => {
    expect(testResultLine({ telegram: "ok", push: "off" }, t)).toBe("Telegram: отправлено · Браузер: выключено");
    expect(testResultLine({ telegram: "blocked", push: "error" }, t)).toBe("Telegram: заблокировано · Браузер: ошибка");
    expect(testResultLine({ telegram: "ok", push: "error", pushError: "403: invalid JWT" }, t)).toBe(
      "Telegram: отправлено · Браузер: ошибка (403: invalid JWT)",
    );
  });
});
