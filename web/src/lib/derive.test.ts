import { describe, it, expect } from "vitest";
import {
  rankByEarnings, topLiveStream, liveStreamsByViewers, livePlayerSlugs, streamUrl, platformUrl, platformLabel, normalizeChannelUrl, playerChannelUrl, twitchParents, embedSrc, liveDuration,
  homeFestival, biggestFirst, countdownTarget, festivalPhase, festivalHeadline, shortSeriesName, countdownParts, earningsByYear, finalTables, bestResult,
  groupFestivalsByMonth, festivalMinBuyIn, festivalDayProgress, slugGradient, groupEventsByDay, groupResultsByEvent, formatEventTime, utcOffsetLabel, mainEventIds, eventBaseName, eventFlight,
  postTitleAndExcerpt, postHeadline, postSeoTitle, postText, postSourceName, isNavActive, localName, parseCredit,
} from "./derive";
import type { Player, Stream, Festival, PlayerResult, TournamentEvent } from "@/types/api";

const player = (o: Partial<Player>): Player => ({
  id: "p", slug: "p", nameEn: "P", nameRu: null, country: null, flagEmoji: null, photoUrl: null,
  totalLive: null, rank: null, ...o,
});
const stream = (o: Partial<Stream>): Stream => ({
  slug: "s", kind: "PLAYER", channelId: "c", handle: null, channelName: "c", avatarUrl: null, lang: null,
  platform: "TWITCH", isLive: false, title: null, viewerCount: null, thumbnailUrl: null, videoId: null,
  startedAt: null, player: null, festival: null, ...o,
});
const festival = (o: Partial<Festival>): Festival => ({
  id: "f", slug: "f", nameEn: "F", nameRu: null, series: null, location: null, country: null,
  startDate: null, endDate: null, status: "UPCOMING", coverUrl: null, guarantee: null, guaranteeCurrency: null, guaranteeUsd: null,
  playersLeft: null, sourceUrl: null, venue: null, timezone: null,
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", prizePool: null, entries: null, dayNumber: null, totalDays: null, events: [], ...o,
});
const result = (o: Partial<PlayerResult>): PlayerResult => ({
  id: "r", playerId: "p", eventId: null, position: null, prize: null, currency: "USD", prizeUsd: o.prize ?? null, date: null,
  country: null, tournamentName: null, seriesName: null, online: false, externalId: null, source: "MANUAL",
  createdAt: "2026-01-01T00:00:00.000Z", ...o,
});
const tEvent = (o: Partial<TournamentEvent>): TournamentEvent => ({
  id: "e", slug: "e", nameEn: "E", startDate: null, endDate: null, buyIn: null, currency: null,
  status: "UPCOMING", prizePool: null, entries: null, guarantee: null, ...o,
});

describe("rankByEarnings", () => {
  it("sorts by totalLive desc, nulls last, without mutating input", () => {
    const input = [player({ slug: "a", totalLive: 10 }), player({ slug: "b" }), player({ slug: "c", totalLive: 30 })];
    expect(rankByEarnings(input).map((p) => p.slug)).toEqual(["c", "a", "b"]);
    expect(input[0].slug).toBe("a");
  });
});

describe("streams", () => {
  const list = [
    stream({ slug: "1", isLive: true, viewerCount: 5 }),
    stream({ slug: "2", isLive: false, viewerCount: 99 }),
    stream({ slug: "3", isLive: true, viewerCount: 50, player: { slug: "vetrov", nameEn: "V", nameRu: null, photoUrl: null, flagEmoji: null } }),
  ];
  it("topLiveStream picks the live stream with most viewers", () => {
    expect(topLiveStream(list)?.slug).toBe("3");
  });
  it("topLiveStream returns null when nobody is live", () => {
    expect(topLiveStream([stream({})])).toBeNull();
  });
  it("liveStreamsByViewers drops offline and sorts desc", () => {
    expect(liveStreamsByViewers(list).map((s) => s.slug)).toEqual(["3", "1"]);
  });
  it("livePlayerSlugs collects slugs of live players", () => {
    expect([...livePlayerSlugs(list)]).toEqual(["vetrov"]);
  });
  it("streamUrl points to our stream page", () => {
    expect(streamUrl(stream({ slug: "twitch-pokerlife" }))).toBe("/streams/twitch-pokerlife");
  });
  it("platformUrl: Twitch login, YouTube UC id or @handle", () => {
    expect(platformUrl(stream({ channelId: "pokerlife" }))).toBe("https://www.twitch.tv/pokerlife");
    expect(platformUrl(stream({ platform: "YOUTUBE", channelId: "UC123" }))).toBe("https://www.youtube.com/channel/UC123");
    expect(platformUrl(stream({ platform: "YOUTUBE", channelId: "handle:TritonPoker" }))).toBe("https://www.youtube.com/@TritonPoker");
    expect(platformUrl(stream({ platform: "YOUTUBE", channelId: "handle:x", handle: "WSOP" }))).toBe("https://www.youtube.com/@WSOP");
    expect(platformLabel(stream({ platform: "YOUTUBE", channelId: "handle:TritonPoker" }))).toBe("youtube.com/@TritonPoker");
  });
  it("normalizeChannelUrl: absolute platform URLs only; junk and foreign hosts → null", () => {
    expect(normalizeChannelUrl("TWITCH", "Spraggy")).toBe("https://www.twitch.tv/spraggy");
    expect(normalizeChannelUrl("TWITCH", "twitch.tv/Spraggy/videos")).toBe("https://www.twitch.tv/spraggy");
    expect(normalizeChannelUrl("YOUTUBE", "UCabc")).toBe("https://www.youtube.com/channel/UCabc");
    expect(normalizeChannelUrl("YOUTUBE", "@Lex")).toBe("https://www.youtube.com/@Lex");
    expect(normalizeChannelUrl("YOUTUBE", "http://m.youtube.com/@Lex")).toBe("https://www.youtube.com/@Lex");
    expect(normalizeChannelUrl("YOUTUBE", "youtube.com/c/legacy")).toBe("https://www.youtube.com/c/legacy");
    for (const [p, v] of [["YOUTUBE", "lex"], ["YOUTUBE", "javascript:alert(1)"], ["YOUTUBE", "https://evil.com/@x"], ["TWITCH", "/relative"], ["TWITCH", "https://youtube.com/@x"], ["TWITCH", ""]] as const) {
      expect(normalizeChannelUrl(p, v)).toBeNull();
    }
  });
  it("playerChannelUrl: the tracked stream (PLAYER first), else the normalised field; no field → null", () => {
    const yt = { platform: "YOUTUBE" as const, channelId: "UClex", handle: "lex" };
    expect(playerChannelUrl("YOUTUBE", [{ ...yt, kind: "STREAMER" as const, channelId: "UCother" }, { ...yt, kind: "PLAYER" as const }], "@Lex"))
      .toBe("https://www.youtube.com/channel/UClex");
    expect(playerChannelUrl("TWITCH", [yt], "Spraggy")).toBe("https://www.twitch.tv/spraggy");
    expect(playerChannelUrl("YOUTUBE", [], "not a link")).toBeNull();
    expect(playerChannelUrl("YOUTUBE", [yt], null)).toBeNull();
  });
  it("twitchParents merges env hosts and the current host", () => {
    expect(twitchParents(" pokerlife.ru, www.pokerlife.ru ,", "localhost")).toEqual(["pokerlife.ru", "www.pokerlife.ru", "localhost"]);
    expect(twitchParents(undefined, "pokerlife.ru")).toEqual(["pokerlife.ru"]);
    expect(twitchParents("pokerlife.ru", "POKERLIFE.RU")).toEqual(["pokerlife.ru"]);
  });
  it("embedSrc: Twitch with every parent, YouTube nocookie by video id, nothing offline", () => {
    expect(embedSrc(stream({ isLive: true, channelId: "pokerstars" }), ["a.ru", "localhost"])).toBe(
      "https://player.twitch.tv/?channel=pokerstars&autoplay=true&muted=true&parent=a.ru&parent=localhost",
    );
    expect(embedSrc(stream({ isLive: true, platform: "YOUTUBE", videoId: "abc_1" }), [])).toBe(
      "https://www.youtube-nocookie.com/embed/abc_1?autoplay=1&mute=1",
    );
    expect(embedSrc(stream({ isLive: true, platform: "YOUTUBE" }), [])).toBeNull();
    expect(embedSrc(stream({ isLive: false, channelId: "x" }), ["a.ru"])).toBeNull();
  });
  it("liveDuration in hours and minutes", () => {
    const start = "2026-12-01T10:00:00Z";
    expect(liveDuration(start, Date.parse("2026-12-01T12:14:30Z"))).toEqual({ hours: 2, minutes: 14 });
    expect(liveDuration(start, Date.parse("2026-12-01T10:05:00Z"))).toEqual({ hours: 0, minutes: 5 });
    expect(liveDuration(null, 0)).toBeNull();
  });
});

describe("biggestFirst", () => {
  it("orders by the bigger of guarantee and prize pool in USD, keeping the order on a tie", () => {
    const list = [
      festival({ slug: "small", guaranteeUsd: 1_000_000 }),
      festival({ slug: "unknown" }),
      festival({ slug: "pool", prizePool: 30_000_000 }),
      festival({ slug: "big", guaranteeUsd: 10_000_000 }),
      festival({ slug: "unknown2" }),
    ];
    expect(biggestFirst(list).map((f) => f.slug)).toEqual(["pool", "big", "small", "unknown", "unknown2"]);
  });
});

describe("homeFestival", () => {
  const now = Date.parse("2026-11-30T09:00:00Z");
  it("picks the soonest upcoming festival", () => {
    const list = [
      festival({ slug: "later", startDate: "2027-01-09T00:00:00Z" }),
      festival({ slug: "soon", startDate: "2026-12-04T00:00:00Z" }),
      festival({ slug: "tbd" }),
    ];
    expect(homeFestival(list, now)?.slug).toBe("soon");
  });
  it("keeps an ongoing festival when it started closer to today than the next one starts", () => {
    const list = [
      festival({ slug: "running", status: "ONGOING", startDate: "2026-11-29T00:00:00Z", endDate: "2026-12-10T00:00:00Z" }),
      festival({ slug: "soon", startDate: "2026-12-04T00:00:00Z" }),
    ];
    expect(homeFestival(list, now)?.slug).toBe("running");
  });
  it("prefers the upcoming one on a tie and one starting today over a running one", () => {
    const running = festival({ slug: "running", status: "ONGOING", startDate: "2026-11-29T00:00:00Z", endDate: "2026-12-10T00:00:00Z" });
    expect(homeFestival([running, festival({ slug: "tomorrow", startDate: "2026-12-01T00:00:00Z" })], now)?.slug).toBe("tomorrow");
    expect(homeFestival([running, festival({ slug: "today", status: "ONGOING", startDate: "2026-11-30T00:00:00Z" })], now)?.slug).toBe("today");
  });
  it("skips finished festivals and ones whose dates are over", () => {
    const list = [
      festival({ slug: "done", status: "FINISHED", startDate: "2026-11-30T00:00:00Z" }),
      festival({ slug: "stale", status: "ONGOING", startDate: "2026-11-01T00:00:00Z", endDate: "2026-11-20T00:00:00Z" }),
    ];
    expect(homeFestival(list, now)).toBeNull();
  });
  it("picks the biggest series by guarantee or prize pool in USD", () => {
    const list = [
      festival({ slug: "small-near", status: "ONGOING", startDate: "2026-11-30T00:00:00Z", endDate: "2026-12-10T00:00:00Z", guaranteeUsd: 250_000 }),
      festival({ slug: "big", status: "ONGOING", startDate: "2026-11-25T00:00:00Z", endDate: "2026-12-17T00:00:00Z", guaranteeUsd: 50_000_000 }),
      festival({ slug: "pool", startDate: "2026-12-05T00:00:00Z", prizePool: 60_000_000 }),
    ];
    expect(homeFestival(list, now)?.slug).toBe("pool");
    expect(homeFestival(list.slice(0, 2), now)?.slug).toBe("big");
  });
  it("leaves a big series starting beyond the horizon out while something runs now", () => {
    const list = [
      festival({ slug: "running", status: "ONGOING", startDate: "2026-11-29T00:00:00Z", endDate: "2026-12-10T00:00:00Z", guaranteeUsd: 1_000_000 }),
      festival({ slug: "far", startDate: "2027-01-09T00:00:00Z", guaranteeUsd: 9_000_000 }),
    ];
    expect(homeFestival(list, now)?.slug).toBe("running");
    expect(homeFestival(list.slice(1), now)?.slug).toBe("far");
  });
});

describe("festivalPhase", () => {
  // venue zone: today flips at 21:00 UTC in Minsk (UTC+3)
  const f = { startDate: "2026-12-02T00:00:00Z", endDate: "2026-12-13T00:00:00Z", timezone: "Europe/Minsk" };
  it("counts days to the start", () => expect(festivalPhase(f, Date.parse("2026-11-29T20:00:00Z"))).toEqual({ kind: "in", days: 3 }));
  it("starts today in the venue zone", () => {
    expect(festivalPhase(f, Date.parse("2026-12-01T21:30:00Z"))).toEqual({ kind: "today" });
    expect(festivalPhase(f, Date.parse("2026-12-02T18:00:00Z"))).toEqual({ kind: "today" });
  });
  it("is running", () => expect(festivalPhase(f, Date.parse("2026-12-04T09:00:00Z"))).toEqual({ kind: "running", day: 3, total: 12 }));
  it("is over", () => expect(festivalPhase(f, Date.parse("2026-12-13T21:00:00Z"))).toBeNull());
  it("defaults to Moscow time without a zone", () =>
    expect(festivalPhase({ startDate: f.startDate, endDate: f.endDate }, Date.parse("2026-12-01T21:30:00Z"))).toEqual({ kind: "today" }));
  it("reads an instant start in the venue zone", () =>
    expect(festivalPhase({ startDate: "2026-12-03T03:00:00Z", endDate: null, timezone: "America/Los_Angeles" }, Date.parse("2026-12-02T20:00:00Z"))).toEqual({ kind: "today" }));
  it("has no start", () => expect(festivalPhase({ startDate: null, endDate: null }, 0)).toBeNull());
});

describe("countdownTarget", () => {
  const f = (o: Partial<Festival>) => festival({ startDate: "2026-12-02T00:00:00Z", timezone: "Europe/Prague", ...o });
  it("is the first event's start when it has a time", () => {
    const events = [tEvent({ id: "b", startDate: "2026-12-03T11:00:00Z" }), tEvent({ id: "a", startDate: "2026-12-02T11:00:00Z" })];
    expect(countdownTarget(f({ events }))).toBe("2026-12-02T11:00:00.000Z");
  });
  it("else midnight of the start day in the venue zone", () => {
    expect(countdownTarget(f({}))).toBe("2026-12-01T23:00:00.000Z");
    expect(countdownTarget(f({ timezone: "America/Los_Angeles" }))).toBe("2026-12-02T08:00:00.000Z");
    expect(countdownTarget(f({ events: [tEvent({ startDate: "2026-12-02T00:00:00Z" })] }))).toBe("2026-12-01T23:00:00.000Z");
  });
  it("defaults to Moscow; null without a start", () => {
    expect(countdownTarget(f({ timezone: null }))).toBe("2026-12-01T21:00:00.000Z");
    expect(countdownTarget(festival({}))).toBeNull();
  });
});

describe("festivalHeadline", () => {
  it("prefers the festival guarantee in its currency", () => {
    expect(festivalHeadline(festival({ guarantee: 5_000_000, guaranteeCurrency: "EUR" }))).toEqual({ kind: "guarantee", amount: 5_000_000, currency: "EUR" });
  });
  it("falls back to the biggest event guarantee, then the cheapest buy-in", () => {
    const events = [tEvent({ id: "a", guarantee: 200_000, currency: "EUR", buyIn: 1100 }), tEvent({ id: "b", guarantee: 1_000_000, currency: "EUR", buyIn: 5300 })];
    expect(festivalHeadline(festival({ events }))).toEqual({ kind: "topGuarantee", amount: 1_000_000, currency: "EUR" });
    expect(festivalHeadline(festival({ events: [tEvent({ buyIn: 110, currency: "EUR" })] }))).toEqual({ kind: "buyIn", amount: 110, currency: "EUR" });
    expect(festivalHeadline(festival({}))).toBeNull();
  });
});

describe("countdownParts", () => {
  it("splits remaining time into days, hours, minutes", () => {
    expect(countdownParts("2026-12-04T14:22:30Z", Date.parse("2026-12-01T00:00:00Z"))).toEqual({ days: 3, hours: 14, minutes: 22 });
  });
  it("clamps to zero in the past", () => {
    expect(countdownParts("2020-01-01T00:00:00Z", Date.parse("2026-01-01T00:00:00Z"))).toEqual({ days: 0, hours: 0, minutes: 0 });
  });
});

describe("results", () => {
  const rs = [
    result({ id: "a", date: "2024-05-01", prize: 100, position: 12 }),
    result({ id: "b", date: "2026-11-12", prize: 1000, position: 1 }),
    result({ id: "c", date: "2026-02-01", prize: 50, position: 9 }),
    result({ id: "d", date: null, prize: 999 }),
  ];
  const online = [...rs, result({ id: "o", date: "2026-11-20", prize: 99999, position: 1, online: true })];
  it("ignores online results in stats", () => {
    expect(earningsByYear(online)).toEqual(earningsByYear(rs));
    expect(finalTables(online)).toBe(finalTables(rs));
    expect(bestResult(online)?.id).toBe("b");
    expect(bestResult([online[4]])).toBeNull();
  });
  it("earningsByYear sums prizes per year ascending and skips undated", () => {
    expect(earningsByYear(rs)).toEqual([{ year: 2024, total: 100 }, { year: 2026, total: 1050 }]);
  });
  it("finalTables counts positions 1..9", () => {
    expect(finalTables(rs)).toBe(2);
  });
  it("bestResult returns the largest prize", () => {
    expect(bestResult(rs)?.id).toBe("b");
    expect(bestResult([])).toBeNull();
  });
  it("compares and sums prizes in USD (prizeUsd), never raw amounts in mixed currencies", () => {
    const mixed = [
      result({ id: "rub", date: "2026-03-01", prize: 400000, currency: "RUB", prizeUsd: 5000 }),
      result({ id: "usd", date: "2026-04-01", prize: 10000, currency: "USD", prizeUsd: 10000 }),
    ];
    expect(earningsByYear(mixed)).toEqual([{ year: 2026, total: 15000 }]);
    expect(bestResult(mixed)?.id).toBe("usd");
  });
});

describe("festivals", () => {
  it("groupFestivalsByMonth keeps input order inside month groups", () => {
    const groups = groupFestivalsByMonth(
      [festival({ slug: "a", startDate: "2026-12-04" }), festival({ slug: "b", startDate: "2026-12-18" }), festival({ slug: "c", startDate: "2027-01-09" })],
      "en",
    );
    expect(groups.map((g) => [g.label, g.items.map((f) => f.slug)])).toEqual([
      ["December 2026", ["a", "b"]],
      ["January 2027", ["c"]],
    ]);
  });
  it("groupFestivalsByMonth capitalizes ru month and drops the year suffix", () => {
    expect(groupFestivalsByMonth([festival({ startDate: "2026-12-04" })], "ru")[0].label).toBe("Декабрь 2026");
  });
  it("festivalMinBuyIn picks the cheapest event with a buy-in", () => {
    const f = festival({ events: [tEvent({ buyIn: 5300, currency: "EUR" }), tEvent({ buyIn: 1100, currency: "EUR" }), tEvent({})] });
    expect(festivalMinBuyIn(f)).toEqual({ amount: 1100, currency: "EUR" });
    expect(festivalMinBuyIn(festival({}))).toBeNull();
  });
  it("festivalDayProgress returns the current day out of total", () => {
    const f = festival({ startDate: "2026-11-25T00:00:00Z", endDate: "2026-12-05T00:00:00Z" });
    expect(festivalDayProgress(f, Date.parse("2026-11-30T12:00:00Z"))).toEqual({ day: 6, total: 11 });
    expect(festivalDayProgress(festival({}), Date.now())).toBeNull();
  });
});

describe("slugGradient", () => {
  it("is deterministic, slug-specific and uses brand tokens", () => {
    expect(slugGradient("ept-prague")).toBe(slugGradient("ept-prague"));
    expect(slugGradient("ept-prague")).toContain("var(--accent-brand)");
    expect(slugGradient("a")).not.toBe(slugGradient("b"));
  });
});

describe("postTitleAndExcerpt", () => {
  it("uses the first line as title and strips markdown", () => {
    expect(postTitleAndExcerpt("## **Как я сыграл AK**\n\nЧетыре стола до [денег](https://x.y).\nСтек 18 бб")).toEqual({
      title: "Как я сыграл AK",
      excerpt: "Четыре стола до денег. Стек 18 бб",
    });
  });
  it("handles empty text", () => {
    expect(postTitleAndExcerpt(null)).toEqual({ title: "", excerpt: "" });
  });
  it("a single paragraph has no headline, even with an early sentence break", () => {
    const text = "Третье место на Red Dragon! Спасибо Макао, вернусь за реваншем в следующем году, а пока отдыхаю и разбираю раздачи.";
    expect(postTitleAndExcerpt(text)).toEqual({ title: "", excerpt: text });
    const zlotnikov = "И еще важная инфа я подписал стак по доте 2 и мои пацаны будут рады вашей поддержке, турнир уже завтра";
    expect(postTitleAndExcerpt(zlotnikov)).toEqual({ title: "", excerpt: zlotnikov });
  });
  it("a short single line is a caption, not a headline", () => {
    expect(postTitleAndExcerpt("Мощный заряд от Бориса вчера получил ⚡️")).toEqual({ title: "", excerpt: "Мощный заряд от Бориса вчера получил ⚡️" });
  });
  it("a long first line followed by more text is not a headline either", () => {
    const first = "PLO-заметка почему двойномастные руки с рундаунами играют лучше чем кажется на первый взгляд в шестимаксе";
    expect(postTitleAndExcerpt(`${first}\nВторая строка`)).toEqual({ title: "", excerpt: `${first} Вторая строка` });
  });
});

describe("isNavActive", () => {
  it("home matches only the root", () => {
    expect(isNavActive("/", "/")).toBe(true);
    expect(isNavActive("/players", "/")).toBe(false);
  });
  it("sections match nested paths", () => expect(isNavActive("/players/vetrov", "/players")).toBe(true));
});

describe("localName", () => {
  const p = { nameEn: "Ivan Petrov", nameRu: "Иван Петров" };
  it("Russian name on ru", () => expect(localName(p, "ru")).toBe("Иван Петров"));
  it("English name on en", () => expect(localName(p, "en")).toBe("Ivan Petrov"));
  it("falls back to English without a Russian name (null, missing or empty)", () => {
    expect(localName({ nameEn: "A", nameRu: null }, "ru")).toBe("A");
    expect(localName({ nameEn: "A" }, "ru")).toBe("A");
    expect(localName({ nameEn: "A", nameRu: "" }, "ru")).toBe("A");
  });
});

describe("postText", () => {
  it("uses the English translation on en", () => {
    expect(postText({ text: "Привет", textEn: "Hello" }, "en")).toBe("Hello");
  });
  it("falls back to the original without a translation", () => {
    expect(postText({ text: "Привет", textEn: null }, "en")).toBe("Привет");
    expect(postText({ text: "Привет", textEn: "" }, "en")).toBe("Привет");
    expect(postText({ text: "Привет" }, "en")).toBe("Привет");
  });
  it("keeps the original on ru", () => {
    expect(postText({ text: "Привет", textEn: "Hello" }, "ru")).toBe("Привет");
  });
  it("reads the excerpts of a feed summary (no full text)", () => {
    expect(postText({ excerpt: "Привет…", excerptEn: "Hello…" }, "en")).toBe("Hello…");
    expect(postText({ excerpt: "Привет…", excerptEn: "Hello…" }, "ru")).toBe("Привет…");
    // ?lang=en: the API already put the English excerpt (or the original) into `excerpt`
    expect(postText({ excerpt: "Hello…" }, "en")).toBe("Hello…");
    expect(postText({ excerpt: null }, "ru")).toBeNull();
  });
  it("prefers the full text when both are there", () => {
    expect(postText({ text: "Полный текст", excerpt: "Полный…" }, "ru")).toBe("Полный текст");
  });
});

describe("postSourceName", () => {
  const player = { id: "p", slug: "p", nameEn: "Sergey", nameRu: "Сергей", photoUrl: null };
  const mediaSource = { id: "m", slug: "m", name: "PokerNews", avatarUrl: null };
  it("prefers the player, Russian name on ru", () => {
    expect(postSourceName({ player, mediaSource }, "ru")).toBe("Сергей");
    expect(postSourceName({ player, mediaSource }, "en")).toBe("Sergey");
    expect(postSourceName({ player: { ...player, nameRu: null }, mediaSource: null }, "ru")).toBe("Sergey");
  });
  it("falls back to the media source, then the site", () => {
    expect(postSourceName({ player: null, mediaSource }, "ru")).toBe("PokerNews");
    expect(postSourceName({ player: null, mediaSource: null }, "ru")).toBe("PokerLife");
  });
});

describe("postHeadline", () => {
  it("uses the explicit title and keeps the whole text as body", () => {
    expect(postHeadline({ title: "Кленин берёт титул", titleEn: "Klenin wins", text: "Первый абзац.\nВторой.", textEn: "First.\nSecond." }, "ru")).toEqual({
      title: "Кленин берёт титул", excerpt: "Первый абзац. Второй.", body: "Первый абзац.\nВторой.",
    });
    expect(postHeadline({ title: "Кленин", titleEn: "Klenin wins", text: "Текст", textEn: "Text" }, "en").title).toBe("Klenin wins");
  });
  it("falls back to the Russian title on /en when there is no English one", () => {
    expect(postHeadline({ title: "Кленин", titleEn: null, text: "Текст", textEn: null }, "en").title).toBe("Кленин");
  });
  it("gives a summary the same headline and excerpt as the full post", () => {
    const text = "**Заголовок** поста\n\nТело [поста](https://x.y) и ещё текст";
    const full = postHeadline({ text }, "ru");
    const summary = postHeadline({ excerpt: "Заголовок поста\nТело поста и ещё текст" }, "ru");
    expect(summary.title).toBe(full.title);
    expect(summary.excerpt).toBe(full.excerpt);
  });
  it("derives title from the first line for TG posts", () => {
    expect(postHeadline({ text: "Заголовок\nТело поста" }, "ru")).toEqual({ title: "Заголовок", excerpt: "Тело поста", body: "Тело поста" });
  });
  it("TG post with a chosen headline: the headline plus the FULL verbatim text (first line kept)", () => {
    const text = "И еще важная инфа\nя подписал стак по доте 2";
    expect(postHeadline({ title: "Злотников подписал команду по Dota 2", titleEn: "Zlotnikov signs a Dota 2 team", untitled: false, text, textEn: "One more thing\nI signed a Dota 2 team" }, "ru"))
      .toEqual({ title: "Злотников подписал команду по Dota 2", excerpt: "И еще важная инфа я подписал стак по доте 2", body: text });
    expect(postHeadline({ title: "Злотников подписал команду по Dota 2", titleEn: "Zlotnikov signs a Dota 2 team", text, textEn: "x" }, "en").title).toBe("Zlotnikov signs a Dota 2 team");
  });
  it("TG post the moderator left untitled: no headline even with a short first line, the whole text is the body", () => {
    const text = "Мощный заряд от Бориса\nвчера получил ⚡️";
    expect(postHeadline({ title: null, untitled: true, text }, "ru")).toEqual({ title: "", excerpt: "Мощный заряд от Бориса вчера получил ⚡️", body: text });
    expect(postHeadline({ title: null, untitled: true, excerpt: "Мощный заряд от Бориса\nвчера получил ⚡️" }, "ru").title).toBe("");
  });
  it("legacy one-paragraph TG post: no headline, the paragraph is the body", () => {
    const text = "И еще важная инфа я подписал стак по доте 2 и мои пацаны будут рады вашей поддержке";
    expect(postHeadline({ title: null, untitled: false, text }, "ru")).toEqual({ title: "", excerpt: text, body: text });
  });
});

describe("postSeoTitle", () => {
  it("uses the headline when there is one", () => {
    expect(postSeoTitle({ title: "Кленин берёт титул", text: "x" }, "Иван", "ru")).toBe("Кленин берёт титул");
  });
  it("untitled: author + the first ~60 chars of the text, cut on a word", () => {
    const text = "И еще важная инфа я подписал стак по доте 2 и мои пацаны будут рады вашей поддержке";
    const t = postSeoTitle({ untitled: true, text }, "Анатолий Злотников", "ru");
    expect(t).toBe("Анатолий Злотников: И еще важная инфа я подписал стак по доте 2 и мои пацаны…");
    expect(postSeoTitle({ untitled: true, text: "Мощный заряд ⚡️" }, "Борис", "ru")).toBe("Борис: Мощный заряд ⚡️");
    expect(postSeoTitle({ untitled: true, text: "" }, "Борис", "ru")).toBe("Борис");
  });
});

describe("groupEventsByDay", () => {
  it("groups by UTC day ascending, undated last, keeps order inside a day", () => {
    const rows = [
      { id: 1, startDate: "2026-12-05T10:00:00.000Z" },
      { id: 2, startDate: null },
      { id: 3, startDate: "2026-12-03T23:30:00.000Z" },
      { id: 4, startDate: "2026-12-05T08:00:00.000Z" },
    ];
    const g = groupEventsByDay(rows);
    expect(g.map((x) => x.key)).toEqual(["2026-12-03", "2026-12-05", ""]);
    expect(g[1].items.map((x) => x.id)).toEqual([1, 4]);
  });
  it("empty in, empty out", () => expect(groupEventsByDay([])).toEqual([]));
  it("uses the venue's local day; date-only values keep their date", () => {
    const rows = [
      { id: 1, startDate: "2026-12-03T22:30:00.000Z" }, // 01:30 on Dec 4 in Minsk
      { id: 2, startDate: "2026-12-03T00:00:00.000Z" }, // date only
    ];
    const g = groupEventsByDay(rows, "Europe/Minsk");
    expect(g.map((x) => [x.key, x.items.map((i) => i.id)])).toEqual([["2026-12-03", [2]], ["2026-12-04", [1]]]);
  });
});

describe("groupResultsByEvent", () => {
  it("follows schedule order and drops events without results", () => {
    const r = [
      { eventId: "b", n: 1 }, { eventId: "a", n: 2 }, { eventId: "b", n: 3 }, { eventId: null, n: 4 },
    ];
    const g = groupResultsByEvent(r, ["a", "c", "b"]);
    expect(g.map((x) => x.eventId)).toEqual(["a", "b"]);
    expect(g[1].items.map((x) => x.n)).toEqual([1, 3]);
  });
});

describe("formatEventTime", () => {
  it("formats UTC HH:MM", () => expect(formatEventTime("2026-12-03T09:05:00.000Z")).toBe("09:05"));
  it("formats in the venue's zone", () => {
    expect(formatEventTime("2026-12-03T09:00:00.000Z", "Europe/Minsk")).toBe("12:00");
    expect(formatEventTime("2026-12-03T21:00:00.000Z", "Europe/Minsk")).toBe("00:00");
  });
  it("hides midnight and null", () => {
    expect(formatEventTime("2026-12-03T00:00:00.000Z")).toBe("");
    expect(formatEventTime(null)).toBe("");
  });
});

describe("utcOffsetLabel", () => {
  it("labels offsets", () => {
    expect(utcOffsetLabel("Europe/Minsk")).toBe("UTC+3");
    expect(utcOffsetLabel("America/Los_Angeles", new Date("2026-12-01T00:00:00Z"))).toBe("UTC−8");
    expect(utcOffsetLabel("UTC")).toBe("UTC+0");
  });
});

describe("mainEventIds", () => {
  it("takes Main Event / High Rollers and the biggest guarantee, never satellites or minis", () => {
    const ev = (id: string, nameEn: string, guarantee: number | null) => ({ id, nameEn, guarantee });
    const ids = mainEventIds([
      ev("a", "RPT Main Event (Day 1A) 9-Max", 240000), ev("b", "Belarus Knockout Championship PKO (Day 1A)", 100000),
      ev("c", "Highrollers Battle By Pokerdom (Day 1)", 110000), ev("d", "Satellite To Highrollers Battle (Day 1)", null),
      ev("e", "Mini Main Event PKO", 30000), ev("f", "Super Highrollers Cup (Final Day)", 70000), ev("g", "Big One", 300000),
    ]);
    expect([...ids].sort()).toEqual(["a", "c", "f", "g"]);
  });
});

describe("eventBaseName / eventFlight", () => {
  it("strips glued flights", () => {
    expect(eventBaseName("RPT Main Event (Day 1A) 9-Max")).toBe("RPT Main Event 9-Max");
    expect(eventBaseName("RPT Main Event (Stage 1A) - Your Stack ➡ (Day 1A)")).toBe("RPT Main Event");
    expect(eventBaseName("Belarus Knockout Championship (Final Day)")).toBe("Belarus Knockout Championship");
    expect(eventBaseName("Ofc Pineapple (Progressive 3-Max)")).toBe("Ofc Pineapple (Progressive 3-Max)");
  });
  it("reads the flight", () => {
    expect(eventFlight({ nameEn: "X (Day 1A)", flight: "Day 1A" })).toBe("1A");
    expect(eventFlight({ nameEn: "X (Final Day)", flight: null })).toBe("final");
    expect(eventFlight({ nameEn: "X", flight: "1B" })).toBe("1B");
    expect(eventFlight({ nameEn: "X", flight: null })).toBe(null);
  });
});

describe("shortSeriesName", () => {
  it.each([
    ["Triton Poker Super High Roller Series Northern Cyprus, Kyrenia", "Triton Northern Cyprus"],
    ["European Poker Tour - EPT Paris, Paris", "EPT Paris"],
    ["World Series of Poker - WSOP Paradise 2025, Paradise Island", "WSOP Paradise 2025"],
    ["Wynn Summer Classic, Las Vegas", "Wynn Summer Classic"],
    ["Merit Poker Classic", "Merit Poker Classic"],
  ])("%s → %s", (input, out) => expect(shortSeriesName(input)).toBe(out));
});

describe("parseCredit", () => {
  it("a bare source (how credits are stored now) is a photo credit", () =>
    expect(parseCredit("Triton Poker")).toEqual({ kind: "photo", source: "Triton Poker" }));
  it("strips a stored «Фото:» / «Photo:» label so the page language picks its own", () => {
    expect(parseCredit("Фото: Triton Poker")).toEqual({ kind: "photo", source: "Triton Poker" });
    expect(parseCredit("photo:pokernews.com")).toEqual({ kind: "photo", source: "pokernews.com" });
    expect(parseCredit("  Фото —  WSOP ")).toEqual({ kind: "photo", source: "WSOP" });
  });
  it("generated images keep the illustration label", () => {
    expect(parseCredit("Иллюстрация: PokerLife")).toEqual({ kind: "illustration", source: "PokerLife" });
    expect(parseCredit("Illustration: PokerLife")).toEqual({ kind: "illustration", source: "PokerLife" });
  });
  it("nothing to show", () => {
    expect(parseCredit(null)).toBeNull();
    expect(parseCredit("Фото:  ")).toBeNull();
  });
});

describe("postSourceAvatar", () => {
  it("player photo, else media avatar, else our logo", async () => {
    const { postSourceAvatar, SITE_AVATAR } = await import("./derive");
    expect(postSourceAvatar({ player: { photoUrl: "p.jpg" }, mediaSource: null } as never)).toBe("p.jpg");
    expect(postSourceAvatar({ player: null, mediaSource: { avatarUrl: "m.jpg" } } as never)).toBe("m.jpg");
    expect(postSourceAvatar({ player: null, mediaSource: null } as never)).toBe(SITE_AVATAR);
  });
});
