// api/test/contractFixtures.ts — full database rows (every column + the relations the routes read) for the
// contract tests. Tests only; outside src, so never built.
import type { MarketRow } from "../src/lib/points/market";

const d = (iso: string) => new Date(iso);

export const author = { id: "pl1", slug: "ivan-petrov", nameEn: "Ivan Petrov", nameRu: "Иван Петров", photoUrl: "https://cdn.example/p.jpg" };
export const mediaSource = { id: "ms1", slug: "pokernews", name: "PokerNews", avatarUrl: null };

export function playerRow(over: Record<string, unknown> = {}) {
  return {
    id: "pl1",
    slug: "ivan-petrov",
    nameEn: "Ivan Petrov",
    nameRu: "Иван Петров",
    country: "RU",
    flagEmoji: "🇷🇺",
    bio: "Bio",
    bioRu: null,
    photoUrl: "https://cdn.example/p.jpg",
    tgChannel: "ivanpoker",
    twitchChannel: null,
    youtubeChannel: "@ivan",
    hendonmobId: "123",
    hendonmobUrl: "https://pokerdb.thehendonmob.com/player.php?n=123",
    totalLive: 1_250_000.5,
    totalOnline: null,
    totalEarnings: 1_250_000.5,
    bestCash: 400_000,
    city: null,
    titles: 3,
    aliases: ["Ваня"],
    region: "CIS",
    isActive: true,
    lastActiveAt: d("2026-11-20T10:00:00.000Z"),
    hmAllTimeRank: 120,
    hmCountryRank: 4,
    gpiRank: null,
    createdAt: d("2025-01-01T00:00:00.000Z"),
    updatedAt: d("2026-11-30T00:00:00.000Z"),
    ...over,
  };
}

export function resultRow(over: Record<string, unknown> = {}) {
  return {
    id: "r1",
    playerId: "pl1",
    eventId: "ev1",
    position: 1,
    prize: 100_000,
    currency: "EUR",
    prizeUsd: 108_000,
    date: d("2026-10-05T00:00:00.000Z"),
    country: "CY",
    tournamentName: "Main Event",
    seriesName: "Merit Poker Classic",
    online: false,
    externalId: "hm-1",
    source: "HENDONMOB",
    createdAt: d("2026-10-06T00:00:00.000Z"),
    player: { ...playerRow() },
    event: { slug: "main-event" },
    ...over,
  };
}

export function eventRow(over: Record<string, unknown> = {}) {
  return {
    id: "ev1",
    slug: "main-event",
    nameEn: "Main Event",
    nameRu: "Главное событие",
    series: "Merit",
    location: "Kyrenia",
    country: "CY",
    startDate: d("2026-10-01T12:00:00.000Z"),
    endDate: null,
    buyIn: 5300,
    prizePool: 2_000_000,
    prizePoolUsd: 2_160_000,
    entries: 400,
    currency: "EUR",
    status: "FINISHED",
    festivalId: "f1",
    externalId: null,
    gameType: "NLH",
    guarantee: 1_000_000,
    flight: null,
    reEntry: true,
    createdAt: d("2026-09-01T00:00:00.000Z"),
    updatedAt: d("2026-10-06T00:00:00.000Z"),
    results: [resultRow()],
    festival: { timezone: "Asia/Nicosia" },
    ...over,
  };
}

export function festivalRow(over: Record<string, unknown> = {}) {
  return {
    id: "f1",
    slug: "merit-classic-2026",
    nameEn: "Merit Poker Classic",
    nameRu: null,
    series: "Merit",
    location: "Kyrenia",
    country: "CY",
    startDate: d("2026-10-01T00:00:00.000Z"),
    endDate: d("2026-10-10T00:00:00.000Z"),
    status: "FINISHED",
    coverUrl: "https://cdn.example/f.jpg",
    guarantee: null,
    guaranteeCurrency: null,
    playersLeft: null,
    videos: ["SnRx2ENI1kg"],
    sourceUrl: "https://example.com/merit",
    hendonmobId: null,
    venue: "Merit Royal",
    timezone: "Asia/Nicosia",
    tier: "WHITELIST",
    liveCoverage: false,
    createdAt: d("2026-08-01T00:00:00.000Z"),
    updatedAt: d("2026-10-10T00:00:00.000Z"),
    events: [eventRow(), eventRow({ id: "ev2", slug: "high-roller", prizePool: null, prizePoolUsd: null, entries: null })],
    _count: { events: 2 },
    ...over,
  };
}

export function postRow(over: Record<string, unknown> = {}) {
  return {
    id: "p1",
    slug: "big-win",
    playerId: "pl1",
    mediaSourceId: null,
    category: "HIGHLIGHTS",
    text: "**Big win** for Ivan\nSecond line",
    textEn: null,
    mediaUrls: ["https://cdn.example/a.jpg", "https://cdn.example/b.mp4"],
    tgMessageId: "42",
    tgChannelId: "-100",
    notionPageId: "notion-1",
    published: true,
    origin: "TG",
    title: null,
    titleEn: null,
    untitled: false,
    sourceUrls: [],
    imageCredit: null,
    posterUrl: null,
    mediaHiddenEn: [],
    hideEn: false,
    festivalId: null,
    eventId: null,
    likeCount: 5,
    commentCount: 2,
    createdAt: d("2026-11-30T09:00:00.000Z"),
    updatedAt: d("2026-11-30T10:00:00.000Z"),
    player: author,
    mediaSource: null,
    // a post about a series: its badge on a feed card
    festival: { slug: "merit-cyprus", series: "Merit", nameEn: "Merit Poker Cyprus", nameRu: null },
    players: [{ player: author }],
    likes: [],
    ...over,
  };
}

export const webPostRow = () =>
  postRow({
    id: "p2",
    slug: "news",
    playerId: null,
    mediaSourceId: "ms1",
    origin: "WEB",
    title: "Заголовок",
    titleEn: "Headline",
    untitled: false,
    text: "Текст",
    textEn: "Text",
    sourceUrls: ["https://source.example/1"],
    imageCredit: "Photo: X",
    festivalId: "f1",
    player: null,
    mediaSource,
    players: [],
  });

export function streamRow(over: Record<string, unknown> = {}) {
  return {
    id: "s1",
    slug: "twitch-ivan",
    kind: "PLAYER",
    platform: "TWITCH",
    channelId: "ivan",
    handle: null,
    channelName: "Ivan",
    avatarUrl: null,
    lang: "ru",
    playerId: "pl1",
    festivalId: null,
    active: true,
    isLive: true,
    title: "Grinding",
    viewerCount: 120,
    thumbnailUrl: "https://cdn.example/t.jpg",
    videoId: null,
    startedAt: d("2026-12-01T08:00:00.000Z"),
    lastChecked: new Date(),
    lastLiveAt: null,
    createdAt: d("2026-01-01T00:00:00.000Z"),
    updatedAt: d("2026-12-01T08:00:00.000Z"),
    player: { slug: "ivan-petrov", nameEn: "Ivan Petrov", nameRu: null, photoUrl: null, flagEmoji: "🇷🇺" },
    festival: null,
    ...over,
  };
}

export const tournamentStreamRow = () =>
  streamRow({
    id: "s2",
    slug: "youtube-merit",
    kind: "TOURNAMENT",
    platform: "YOUTUBE",
    channelId: "UC123",
    handle: "meritpoker",
    channelName: "Merit Poker",
    playerId: null,
    festivalId: "f1",
    videoId: "vid1",
    // the checker has not confirmed this live flag for an hour → reads as offline
    lastChecked: d("2026-01-01T00:00:00.000Z"),
    player: null,
    festival: { slug: "merit-classic-2026", nameEn: "Merit Poker Classic", nameRu: null, coverUrl: null },
  });

export function commentRow(over: Record<string, unknown> = {}) {
  return {
    id: "c1",
    postId: "p1",
    userId: "u1",
    text: "Nice!",
    status: "VISIBLE",
    reportCount: 0,
    createdAt: d("2026-11-30T11:00:00.000Z"),
    user: { id: "u1", googleId: "g1", email: "a@b.c", nickname: null, name: "Ann", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null, playerId: "pl1" },
    ...over,
  };
}

/** Far ahead so the market stays OPEN in any test run. */
export const MARKET_CLOSES_AT = new Date("2099-01-01T00:00:00Z");

export const marketRow: MarketRow = {
  slug: "kto-vyigraet-main-event",
  kind: "WINNER",
  question: "Кто выиграет Main Event?",
  questionEn: "Who wins the Main Event?",
  rules: null,
  rulesEn: null,
  closesAt: MARKET_CLOSES_AT,
  status: "OPEN",
  winnerId: null,
  resolvedAt: null,
  festival: { slug: "wsop-paradise-2026", series: "WSOP", nameEn: "WSOP Paradise", nameRu: null },
  player: null,
  outcomes: [
    { id: "o1", label: "Да", labelEn: "Yes", pool: 30, player: null },
    { id: "o2", label: "Нет", labelEn: "No", pool: 10, player: { slug: "p1", photoUrl: "https://cdn/p1.jpg" } },
  ],
  _count: { stakes: 4 },
};
