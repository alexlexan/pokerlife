import { describe, it, expect } from "vitest";
import {
  absorbHandleRow, alsoLive, compareStreams, handleDue, isStaleLive, mergeHandleRow, parseChannelUrl, parseLiveFilter, parseStreamBody,
  pickRegistryMatch, playerChannel, playerStreamOps, relatedTarget, streamNote, streamSlug, syncPlayerStreams, toPublicStream, withFreshLive,
} from "./streams";
import { fakeStreamDb } from "../../test/fakeStreamDb";
import type { Prisma } from "../generated/prisma/client";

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
  it.each(["https://www.twitch.tv/videos/123456", "twitch.tv/directory/category/poker", "twitch.tv/settings/profile", "twitch.tv/search?term=poker", "twitch.tv/popout/x/chat", "twitch.tv/moderator/x"])(
    "rejects the Twitch page %s", (url) => expect(() => parseChannelUrl(url)).toThrow(/no Twitch channel/),
  );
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
    expect(playerChannel("TWITCH", "videos")).toBeNull();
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

  it("reuses the registry row that already tracks the channel (any owner), e.g. a resolved UC… row by handle", () => {
    const ops = playerStreamOps({ twitchChannel: null, youtubeChannel: "@Lex" }, [s("YOUTUBE", "handle:lex")], {
      YOUTUBE: s("YOUTUBE", "UClex", { handle: "lex", kind: "STREAMER" }),
    });
    expect(ops).toEqual([
      { op: "upsert", platform: "YOUTUBE", channelId: "UClex", handle: "Lex" },
      { op: "deactivate", platform: "YOUTUBE", channelId: "handle:lex" },
    ]);
  });

  it("skips a tournament/streamer row the operator switched off (no claim, no revival)", () => {
    const ops = playerStreamOps({ twitchChannel: "wsop", youtubeChannel: null }, [s("TWITCH", "oldone")], {
      TWITCH: s("TWITCH", "wsop", { kind: "TOURNAMENT", active: false }),
    });
    expect(ops).toEqual([
      { op: "skip", platform: "TWITCH", channelId: "wsop" },
      { op: "deactivate", platform: "TWITCH", channelId: "oldone" },
    ]);
  });

  it("an inactive PLAYER row is reused (the player set the channel again)", () => {
    const ops = playerStreamOps({ twitchChannel: "spraggy", youtubeChannel: null }, [], { TWITCH: s("TWITCH", "spraggy", { active: false }) });
    expect(ops).toEqual([{ op: "upsert", platform: "TWITCH", channelId: "spraggy" }]);
  });
});

describe("pickRegistryMatch", () => {
  it("resolved over handle:, then active; none → null", () => {
    expect(pickRegistryMatch([{ channelId: "handle:x", active: true }, { channelId: "UCx", active: false }])).toEqual({ channelId: "UCx", active: false });
    expect(pickRegistryMatch([{ channelId: "UCa", active: false }, { channelId: "UCb", active: true }])).toEqual({ channelId: "UCb", active: true });
    expect(pickRegistryMatch([])).toBeNull();
  });
});

describe("mergeHandleRow", () => {
  const row = (extra: Partial<Parameters<typeof mergeHandleRow>[0]> = {}) =>
    ({ kind: "PLAYER" as const, active: true, playerId: null, festivalId: null, lang: null, avatarUrl: null, ...extra });

  it("kept's non-null fields win, gaps are filled from the handle row", () => {
    const kept = row({ kind: "STREAMER", lang: "en", avatarUrl: "a" });
    const h = row({ playerId: "p1", festivalId: "f1", lang: "ru", avatarUrl: "b" });
    expect(mergeHandleRow(kept, h, "Lex")).toEqual({
      handle: "Lex", playerId: "p1", festivalId: "f1", lang: "en", avatarUrl: "a", kind: "STREAMER", active: true,
    });
  });
  it("an inactive kept row comes back with the handle row's kind", () => {
    expect(mergeHandleRow(row({ active: false }), row({ kind: "TOURNAMENT", festivalId: "f" }), "x"))
      .toMatchObject({ kind: "TOURNAMENT", active: true, festivalId: "f" });
  });
  it("a tournament/streamer row the operator switched off is not revived by a player's handle row", () => {
    expect(mergeHandleRow(row({ kind: "TOURNAMENT", active: false }), row({ playerId: "p1" }), "x"))
      .toMatchObject({ kind: "TOURNAMENT", active: false, playerId: "p1" });
  });
});

describe("live freshness", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const ago = (min: number) => new Date(now.getTime() - min * 60_000);
  const st = (isLive: boolean, lastChecked: Date | null) =>
    ({ slug: "x", isLive, lastChecked, videoId: isLive ? "v" : null, viewerCount: isLive ? 5 : null, startedAt: isLive ? ago(60) : null, title: "T" });

  it("live and confirmed within 10 min = fresh; older or never checked = stale; offline is never stale", () => {
    expect(isStaleLive(st(true, ago(9)), now)).toBe(false);
    expect(isStaleLive(st(true, ago(11)), now)).toBe(true);
    expect(isStaleLive(st(true, null), now)).toBe(true);
    expect(isStaleLive(st(false, ago(600)), now)).toBe(false);
  });
  it("withFreshLive clears the live fields of a stale row, keeps the title", () => {
    expect(withFreshLive(st(true, ago(30)), now)).toEqual({ slug: "x", isLive: false, lastChecked: ago(30), videoId: null, viewerCount: null, startedAt: null, title: "T" });
    const fresh = st(true, ago(2));
    expect(withFreshLive(fresh, now)).toBe(fresh);
  });
  it("toPublicStream drops lastChecked", () => {
    expect(toPublicStream(st(true, ago(30)), now)).toEqual({ slug: "x", isLive: false, videoId: null, viewerCount: null, startedAt: null, title: "T" });
    expect(toPublicStream(st(true, ago(1)), now)).not.toHaveProperty("lastChecked");
  });
});

describe("unresolved handles", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const h = (lastChecked: Date | null, channelId = "handle:nobody") => ({ channelId, handle: "nobody", lastChecked });
  it("handleDue: never tried, or the last miss is ≥ 24 h old; resolved rows never", () => {
    expect(handleDue(h(null), now)).toBe(true);
    expect(handleDue(h(new Date(now.getTime() - 23 * 3600_000)), now)).toBe(false);
    expect(handleDue(h(new Date(now.getTime() - 24 * 3600_000)), now)).toBe(true);
    expect(handleDue(h(null, "UCx"), now)).toBe(false);
  });
  it("streamNote flags a missed handle only", () => {
    expect(streamNote(h(now))).toMatch(/^handle not found: YouTube has no @nobody/);
    expect(streamNote(h(null))).toBeNull();
    expect(streamNote(h(now, "UCx"))).toBeNull();
  });
});

describe("syncPlayerStreams + absorbHandleRow (in-memory db)", () => {
  const player = (youtubeChannel: string | null, twitchChannel: string | null = null) =>
    ({ id: "p1", slug: "lex-veldhuis", nameEn: "Lex Veldhuis", twitchChannel, youtubeChannel });
  const tx = (db: ReturnType<typeof fakeStreamDb>) => db as unknown as Prisma.TransactionClient;

  it("no ping-pong: a handle row merged into the tracked UC… row is not re-created by the next profile sync", async () => {
    const db = fakeStreamDb([{ id: "U", slug: "youtube-lex", kind: "STREAMER", channelId: "UClex", channelName: "Lex", lang: "en" }]);
    // 1) the profile names @Lex; nobody knows yet that it is UClex → a handle row
    await syncPlayerStreams(tx(db), player("@Lex"));
    const h = db.rows.find((r) => r.channelId === "handle:lex")!;
    expect(h).toMatchObject({ kind: "PLAYER", playerId: "p1", handle: "Lex" });
    // 2) the checker resolves @Lex → UClex (already tracked): merge and delete the handle row
    await absorbHandleRow(tx(db), h.id, "U", "Lex");
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({ id: "U", kind: "STREAMER", handle: "Lex", playerId: "p1", lang: "en", active: true });
    // 3) the profile is saved again: the UC… row is found by its handle, nothing new is created
    for (let i = 0; i < 2; i++) {
      const ops = await syncPlayerStreams(tx(db), player("https://youtube.com/@lex"));
      expect(ops).toEqual([{ op: "upsert", platform: "YOUTUBE", channelId: "UClex", handle: "lex" }]);
      expect(db.rows.map((r) => r.id)).toEqual(["U"]);
      expect(db.rows[0]).toMatchObject({ active: true, playerId: "p1" });
    }
  });

  it("finds a channel tracked by another owner by UC… id instead of creating a duplicate", async () => {
    const db = fakeStreamDb([{ id: "T", kind: "TOURNAMENT", channelId: "UCwsop", festivalId: "f1", playerId: "other" }]);
    await syncPlayerStreams(tx(db), player("UCwsop"));
    expect(db.rows).toHaveLength(1);
    // a tournament row keeps the player it is linked to
    expect(db.rows[0]).toMatchObject({ kind: "TOURNAMENT", playerId: "other", active: true });
  });

  it("an active streamer row without a player is claimed", async () => {
    const db = fakeStreamDb([{ id: "S", kind: "STREAMER", platform: "TWITCH", channelId: "spraggy" }]);
    await syncPlayerStreams(tx(db), player(null, "Spraggy"));
    expect(db.rows[0]).toMatchObject({ playerId: "p1", active: true, kind: "STREAMER" });
  });

  it("M7: a tournament/streamer row the operator switched off is neither claimed nor reactivated", async () => {
    const db = fakeStreamDb([{ id: "T", kind: "TOURNAMENT", platform: "TWITCH", channelId: "wsop", active: false }]);
    const ops = await syncPlayerStreams(tx(db), player(null, "twitch.tv/wsop"));
    expect(ops).toEqual([{ op: "skip", platform: "TWITCH", channelId: "wsop" }]);
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({ active: false, playerId: null });
  });

  it("changing the channel deactivates the player's old PLAYER row and creates the new one", async () => {
    const db = fakeStreamDb([{ id: "old", slug: "twitch-old", platform: "TWITCH", channelId: "oldone", playerId: "p1" }]);
    await syncPlayerStreams(tx(db), player(null, "newone"));
    expect(db.rows.find((r) => r.id === "old")).toMatchObject({ active: false });
    expect(db.rows.find((r) => r.channelId === "newone")).toMatchObject({ slug: "twitch-newone", kind: "PLAYER", playerId: "p1", active: true });
  });
});

describe("parseStreamBody", () => {
  const CDN = "https://life-ynoig.cdn.europe.novps.app/a.jpg";
  it("create: parses the url and maps displayName → channelName", () => {
    const r = parseStreamBody({ url: "https://www.youtube.com/@WSOP", kind: "TOURNAMENT", lang: "EN", displayName: "WSOP", avatarUrl: CDN, festivalSlug: "wsop-2026" }, "create");
    expect(r).toEqual({
      channel: { platform: "YOUTUBE", handle: "WSOP" },
      data: { kind: "TOURNAMENT", lang: "en", channelName: "WSOP", avatarUrl: CDN },
      festivalSlug: "wsop-2026",
    });
  });
  it("create: url and kind are required", () => {
    expect(parseStreamBody({ kind: "STREAMER" }, "create")).toEqual({ error: "url is required" });
    expect(parseStreamBody({ url: "twitch.tv/x1x" }, "create")).toEqual({ error: "kind is required" });
  });
  it("create: a bad url is a 400 message", () => {
    expect(parseStreamBody({ url: "https://kick.com/x", kind: "STREAMER" }, "create")).toEqual({ error: expect.stringMatching(/Twitch or YouTube/) });
  });
  it("PLAYER kind needs a player", () => {
    expect(parseStreamBody({ url: "twitch.tv/abc", kind: "PLAYER" }, "create")).toEqual({ error: "kind PLAYER needs playerSlug" });
  });
  it("rejects non-CDN avatars, bad kinds and bad languages", () => {
    expect(parseStreamBody({ avatarUrl: "https://static-cdn.jtvnw.net/x.png" }, "update")).toHaveProperty("error", expect.stringMatching(/media CDN/));
    expect(parseStreamBody({ kind: "NEWS" }, "update")).toHaveProperty("error", expect.stringMatching(/kind must be one of/));
    expect(parseStreamBody({ lang: "russian" }, "update")).toEqual({ error: "lang must be a 2-letter language code" });
  });
  it("update: url is not accepted, null clears player/festival, active toggles", () => {
    expect(parseStreamBody({ url: "twitch.tv/abc" }, "update")).toEqual({ error: "url cannot be changed: add the channel anew" });
    expect(parseStreamBody({ playerSlug: null, festivalSlug: null, active: false }, "update")).toEqual({
      data: { active: false }, playerSlug: null, festivalSlug: null,
    });
  });
});

describe("compareStreams", () => {
  const row = (slug: string, isLive: boolean, kind: "PLAYER" | "TOURNAMENT" | "STREAMER", viewerCount: number | null) =>
    ({ slug, isLive, kind, viewerCount, channelName: slug });
  it("live first, then tournament > player > streamer, then viewers desc", () => {
    const rows = [
      row("off-t", false, "TOURNAMENT", null),
      row("live-s-big", true, "STREAMER", 9000),
      row("live-p", true, "PLAYER", 10),
      row("live-t-small", true, "TOURNAMENT", 5),
      row("live-t-big", true, "TOURNAMENT", 500),
      row("live-t-null", true, "TOURNAMENT", null),
      row("off-s", false, "STREAMER", null),
      row("off-p", false, "PLAYER", null),
    ];
    expect([...rows].sort(compareStreams).map((r) => r.slug)).toEqual([
      "live-t-big", "live-t-small", "live-t-null", "live-p", "live-s-big", "off-t", "off-p", "off-s",
    ]);
  });
});

describe("parseLiveFilter", () => {
  it("true / false / anything else = no filter", () => {
    expect(parseLiveFilter("true")).toBe(true);
    expect(parseLiveFilter("false")).toBe(false);
    expect(parseLiveFilter(undefined)).toBeUndefined();
    expect(parseLiveFilter("yes")).toBeUndefined();
  });
});

describe("relatedTarget", () => {
  it("festival wins over player; none → null", () => {
    expect(relatedTarget({ festivalId: "f", playerId: "p" })).toEqual({ festivalId: "f" });
    expect(relatedTarget({ festivalId: null, playerId: "p" })).toEqual({ playerId: "p" });
    expect(relatedTarget({ festivalId: null, playerId: null })).toBeNull();
  });
});

describe("alsoLive", () => {
  it("other live streams in list order, not cut", () => {
    const rows = ["a", "b", "c", "d", "e", "f"].map((slug, i) => ({ slug, isLive: i !== 2 }));
    expect(alsoLive(rows, "b").map((r) => r.slug)).toEqual(["a", "d", "e", "f"]);
    expect(alsoLive(rows, "a").map((r) => r.slug)).toEqual(["b", "d", "e", "f"]);
  });
});
