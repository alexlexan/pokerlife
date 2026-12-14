import { describe, expect, it, vi } from "vitest";
import { AVATAR_TRIES, KEYS, MEDIA_TRIES, pollX, type PollDeps, type XCard } from "./poll";
import { XApiError, type SearchParams, type XApi } from "./client";
import type { XTweet } from "./tweet";

const NOW = new Date("2026-12-11T12:00:00Z");

function memStore(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return { data, get: async (k: string) => data.get(k) ?? null, set: async (k: string, v: string) => void data.set(k, v) };
}

const tw = (id: string, author: string, text = "A long enough post about the Main Event final table"): XTweet =>
  ({ id, author_id: author, text, created_at: "2026-12-11T11:30:00Z" });

function setup(opts: { pages?: XTweet[][]; store?: Record<string, string>; monthlyUnits?: number; search?: XApi["searchRecent"] } = {}) {
  const pages = [...(opts.pages ?? [[]])];
  const calls: SearchParams[] = [];
  const api: XApi = {
    searchRecent: opts.search ?? (async (p) => {
      calls.push(p);
      return { tweets: pages.shift() ?? [], media: [], nextToken: null };
    }),
    usersByUsernames: vi.fn(async (hs: string[]) => hs.filter((h) => h !== "ghost").map((h) => ({ id: `id-${h}`, username: h }))),
  };
  const store = memStore(opts.store);
  const cards: XCard[] = [];
  const deps: PollDeps = {
    api,
    store,
    accounts: [{ handle: "phil", playerSlug: "phil-hellmuth" }, { handle: "wsop", mediaSourceSlug: "x-wsop" }, { handle: "ghost", playerSlug: "g" }],
    monthlyUnits: opts.monthlyUnits ?? 10000,
    billMedia: true,
    storeMedia: async (url) => `https://cdn/${url.split("/").pop()}`,
    createCard: async (c) => void cards.push(c),
    now: () => NOW,
    log: () => {},
  };
  return { deps, store, cards, calls, api };
}

describe("pollX media", () => {
  const video = (id: string): XTweet => ({ ...tw(id, "id-phil"), attachments: { media_keys: ["v"] } });
  const media = [{ media_key: "v", type: "video", variants: [
    { content_type: "video/mp4", bit_rate: 2000, url: "https://video.twimg.com/high.mp4" },
    { content_type: "video/mp4", bit_rate: 800, url: "https://video.twimg.com/low.mp4" },
  ] }];
  const withMedia = (pages: XTweet[][]) => async () => ({ tweets: pages.shift() ?? [], media, nextToken: null });

  it("retries a failed file, then falls back to a smaller variant of the video", async () => {
    const tried: string[] = [];
    const { deps, cards } = setup({ search: withMedia([[video("200")]]) });
    deps.storeMedia = async (url) => {
      tried.push(url.split("/").pop()!);
      if (url.endsWith("high.mp4")) throw new Error("too large");
      return `https://cdn/${url.split("/").pop()}`;
    };
    await pollX(deps);
    expect(tried).toEqual([...Array(MEDIA_TRIES).fill("high.mp4"), "low.mp4"]);
    expect(cards[0].mediaUrls).toEqual(["https://cdn/low.mp4"]);
    expect(cards[0].reviewReason).toBeUndefined();
  });

  it("media that never downloads is dropped: the card is created without it, not in review", async () => {
    const { deps, cards } = setup({ search: withMedia([[video("200")]]) });
    deps.storeMedia = async () => { throw new Error("403"); };
    await pollX(deps);
    expect(cards).toHaveLength(1);
    expect(cards[0].mediaUrls).toEqual([]);
    expect(cards[0].reviewReason).toBeUndefined();
  });
});

describe("pollX", () => {
  it("looks ids up once, reads the first hour, cards oldest first, charges and moves the window", async () => {
    const { deps, store, cards, calls, api } = setup({ pages: [[tw("300", "id-wsop"), tw("200", "id-phil")]] });
    const r = await pollX(deps);
    expect(api.usersByUsernames).toHaveBeenCalledWith(["phil", "wsop", "ghost"]);
    expect(calls).toHaveLength(1);
    expect(calls[0].query).toContain("from:phil OR from:wsop");
    expect(calls[0].query).not.toContain("ghost");
    expect(calls[0].startTime.toISOString()).toBe("2026-12-11T10:59:30.000Z");
    expect(cards.map((c) => [c.postId, c.playerSlug ?? c.mediaSourceSlug])).toEqual([["200", "phil-hellmuth"], ["300", "x-wsop"]]);
    expect(cards[0].url).toBe("https://x.com/phil/status/200");
    expect(r.spent).toBe(2 * 2 + 2); // two users + two posts
    expect(store.data.get(KEYS.month(NOW))).toBe("6");
    expect(store.data.get(KEYS.lastId)).toBe("300");
    expect(store.data.get(KEYS.windowEnd)).toBe("2026-12-11T11:59:30.000Z");

    // the next poll: no lookups, window from the stored end
    (api.usersByUsernames as ReturnType<typeof vi.fn>).mockClear();
    await pollX({ ...deps, now: () => new Date("2026-12-11T12:30:00Z"), api: { ...api, searchRecent: async (p) => { calls.push(p); return { tweets: [], media: [], nextToken: null }; } } });
    expect(api.usersByUsernames).toHaveBeenCalledWith(["ghost"]);
    expect(calls[1].startTime.toISOString()).toBe("2026-12-11T11:59:30.000Z");
  });

  it("never asks for more posts than the budget has left and stops below a page", async () => {
    // 3100/month on Dec 11 (21 days left): 147 today; 140 already spent → 7 left < 10
    const { deps, calls } = setup({ monthlyUnits: 3100, store: { [KEYS.userIds]: JSON.stringify({ phil: "id-phil", wsop: "id-wsop", ghost: "x" }), [KEYS.day(NOW)]: "140", [KEYS.month(NOW)]: "140" } });
    const r = await pollX(deps);
    expect(calls).toHaveLength(0);
    expect(r.stoppedBy).toBe("budget");

    const ok = setup({ monthlyUnits: 3100, store: { [KEYS.userIds]: JSON.stringify({ phil: "id-phil", wsop: "id-wsop", ghost: "x" }), [KEYS.day(NOW)]: "100", [KEYS.month(NOW)]: "100" } });
    await pollX(ok.deps);
    expect(ok.calls[0].maxResults).toBe(47); // floor(3100 / 21 days left) = 147 for today, 100 already spent
  });

  it("does not double cards when a window is read again, and keeps the window after an error", async () => {
    const ids = JSON.stringify({ phil: "id-phil", wsop: "id-wsop", ghost: "id-ghost" });
    const { deps, cards, store } = setup({ store: { [KEYS.userIds]: ids, [KEYS.lastId]: "250", [KEYS.windowEnd]: "2026-12-11T11:00:00.000Z" }, pages: [[tw("200", "id-phil"), tw("300", "id-phil")]] });
    await pollX(deps);
    expect(cards.map((c) => c.postId)).toEqual(["300"]);

    const failing = setup({ store: { [KEYS.userIds]: ids, [KEYS.windowEnd]: "2026-12-11T11:00:00.000Z" }, search: async () => { throw new XApiError(429, "too many"); } });
    const r = await pollX(failing.deps);
    expect(r.stoppedBy).toBe("error");
    expect(failing.store.data.get(KEYS.windowEnd)).toBe("2026-12-11T11:00:00.000Z");
    expect(store.data.get(KEYS.windowEnd)).toBe("2026-12-11T11:59:30.000Z");
  });

  it("catches up at most a day and skips posts not worth a card", async () => {
    const ids = JSON.stringify({ phil: "id-phil", wsop: "id-wsop", ghost: "id-ghost" });
    const { deps, cards, calls } = setup({ store: { [KEYS.userIds]: ids, [KEYS.windowEnd]: "2026-12-01T00:00:00.000Z" }, pages: [[tw("5", "id-phil", "gg"), tw("6", "id-unknown")]] });
    const r = await pollX(deps);
    expect(calls[0].startTime.toISOString()).toBe("2026-12-10T11:59:30.000Z");
    expect(cards).toHaveLength(0);
    expect(r.skipped).toBe(1);
  });
});

describe("pollX avatars", () => {
  const sources = [
    { handle: "wsop", mediaSourceSlug: "x-wsop", needsAvatar: true },
    { handle: "wpt", mediaSourceSlug: "x-wpt" },
    { handle: "phil", playerSlug: "phil-hellmuth" },
  ];
  const users = (hs: string[]) => hs.map((h) => ({ id: `id-${h}`, username: h, profile_image_url: `https://pbs.twimg.com/${h}_normal.jpg` }));

  it("looks a known source up once more for its avatar, sets it, and never asks again", async () => {
    const { deps, store, api } = setup({ store: { [KEYS.userIds]: JSON.stringify({ wsop: "id-wsop", wpt: "id-wpt", phil: "id-phil" }) } });
    (api.usersByUsernames as ReturnType<typeof vi.fn>).mockImplementation(async (hs: string[]) => users(hs));
    const setAvatar = vi.fn(async () => {});
    const r = await pollX({ ...deps, accounts: sources, setAvatar });
    expect(api.usersByUsernames).toHaveBeenCalledWith(["wsop"]);
    expect(setAvatar).toHaveBeenCalledWith(sources[0], "https://pbs.twimg.com/wsop_normal.jpg");
    expect(r.spent).toBe(2);
    expect(JSON.parse(store.data.get(KEYS.avatarTried)!)).toEqual({ wsop: AVATAR_TRIES });

    (api.usersByUsernames as ReturnType<typeof vi.fn>).mockClear();
    await pollX({ ...deps, accounts: sources, setAvatar });
    expect(api.usersByUsernames).not.toHaveBeenCalled();
  });

  it("a failed avatar is retried up to AVATAR_TRIES polls, then left alone; the poll goes on", async () => {
    const { deps, store, api } = setup();
    (api.usersByUsernames as ReturnType<typeof vi.fn>).mockImplementation(async (hs: string[]) => users(hs));
    const log = vi.fn();
    const failing = { ...deps, accounts: sources, log, setAvatar: async () => { throw new Error("boom"); } };
    await pollX(failing);
    expect(api.usersByUsernames).toHaveBeenCalledWith(["wsop", "wpt", "phil"]);
    expect(log).toHaveBeenCalledWith(`avatar of wsop failed (1/${AVATAR_TRIES}): boom`);
    expect(store.data.get(KEYS.windowEnd)).toBeTruthy();
    for (let i = 1; i < AVATAR_TRIES; i++) await pollX(failing);
    expect(JSON.parse(store.data.get(KEYS.avatarTried)!)).toEqual({ wsop: AVATAR_TRIES });
    (api.usersByUsernames as ReturnType<typeof vi.fn>).mockClear();
    await pollX(failing);
    expect(api.usersByUsernames).not.toHaveBeenCalled();
  });

  it("without setAvatar nothing extra is looked up", async () => {
    const { deps, api } = setup({ store: { [KEYS.userIds]: JSON.stringify({ wsop: "id-wsop", wpt: "id-wpt", phil: "id-phil" }) } });
    await pollX({ ...deps, accounts: sources });
    expect(api.usersByUsernames).not.toHaveBeenCalled();
  });
});
