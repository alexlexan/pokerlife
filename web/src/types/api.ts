export interface Player {
  id: string;
  slug: string;
  nameEn: string;
  nameRu: string | null;
  country: string | null;
  flagEmoji: string | null;
  photoUrl: string | null;
  totalLive: number | null;
  totalOnline: number | null;
  bestCash: number | null;
  tgChannel: string | null;
  twitchChannel: string | null;
  youtubeChannel: string | null;
  hendonmobId: string | null;
  /** Place in the all-time live earnings ranking (GET /players; PlayerDetail: null without totalLive) */
  rank?: number | null;
  // ── design fields pending API support (docs/superpowers/specs/2026-11-30-backend-gaps.md)
  followersCount?: number;
  titles?: number;
  city?: string | null;
}

/**
 * GET /players/month: «Игрок месяца» candidates, best first. `monthEarnings` is null only for the fallback
 * (nobody cashed this month yet → the all-time live leader).
 */
export type MonthPlayer = Pick<Player, "id" | "slug" | "nameEn" | "nameRu" | "flagEmoji" | "photoUrl" | "totalLive"> & {
  monthEarnings: number | null;
};

export interface PlayerResult {
  id: string;
  position: number | null;
  prize: number | null;
  currency: string | null;
  /** `prize` in USD (API converts at write time); null for an unknown currency */
  prizeUsd?: number | null;
  date: string | null;
  country: string | null;
  tournamentName: string | null;
  seriesName: string | null;
  online?: boolean;
}

type PostAuthor = { id: string; slug: string; nameEn: string; nameRu: string | null; photoUrl: string | null };

/**
 * Post as listed (GET /posts, festival news, player grid): excerpts instead of the full text and no viewer
 * state, so lists are cacheable. `likedByMe` is merged in on the client from GET /posts/likes.
 */
export interface PostSummary {
  id: string;
  slug: string;
  category: string;
  /** Set for WEB/DATA posts (rewritten news); TG posts keep the headline in the text */
  title?: string | null;
  titleEn?: string | null;
  origin?: "TG" | "WEB" | "DATA";
  /** Plain-text start of the post (markdown stripped, line breaks kept, ≤ 600 chars). With `?lang` it is that language's. */
  excerpt: string | null;
  /** Only when the list was requested without `?lang` */
  excerptEn?: string | null;
  mediaUrls: string[];
  createdAt: string;
  likeCount: number;
  likedByMe?: boolean;
  commentsCount?: number;
  player: PostAuthor | null;
  mediaSource: {
    id: string;
    slug: string;
    name: string;
    avatarUrl: string | null;
  } | null;
}

/** GET /posts/:slug — the full post (post page, feed modal). */
export interface Post extends Omit<PostSummary, "excerpt" | "excerptEn" | "likedByMe"> {
  text: string | null;
  /** English translation; null until translated */
  textEn?: string | null;
  sourceUrls?: string[];
  imageCredit?: string | null;
  /** Every player the post is about (besides the TG author in `player`) */
  players?: PostAuthor[];
  updatedAt?: string;
  likedByMe: boolean;
}

/** Anything a card or the modal can render: a list summary or a full post. */
export type AnyPost = PostSummary | Post;

/** Post as returned inside a player profile (no author block — it is the player). */
export type PlayerPost = Pick<
  PostSummary,
  "id" | "slug" | "category" | "title" | "titleEn" | "excerpt" | "excerptEn" | "mediaUrls" | "createdAt" | "likeCount" | "commentsCount"
>;

export interface PlayerDetail extends Player {
  bio: string | null;
  bioRu: string | null;
  /** Only the last 2 years; older ones via GET /players/:slug/results */
  results: PlayerResult[];
  /** All-time counts and stats (live results unless named online) */
  resultsTotal?: number;
  onlineResultsTotal?: number;
  finalTablesTotal?: number;
  bestResult?: PlayerResult | null;
  /** Live winnings per year in USD, ascending */
  earningsByYear?: { year: number; total: number }[];
  posts: PlayerPost[];
  postsCount?: number;
  streams: Array<{
    id: string;
    slug: string;
    kind: StreamKind;
    platform: "TWITCH" | "YOUTUBE";
    channelId: string;
    /** YouTube @handle (without @) */
    handle: string | null;
    channelName: string;
    isLive: boolean;
    title: string | null;
    viewerCount: number | null;
    thumbnailUrl: string | null;
  }>;
}

export interface TournamentEvent {
  id: string;
  slug: string;
  nameEn: string;
  startDate: string | null;
  endDate: string | null;
  buyIn: number | null;
  currency: string | null;
  status: "UPCOMING" | "ONGOING" | "FINISHED";
}

export interface Festival {
  id: string;
  slug: string;
  nameEn: string;
  nameRu: string | null;
  series: string | null;
  location: string | null;
  country: string | null;
  startDate: string | null;
  endDate: string | null;
  status: "UPCOMING" | "ONGOING" | "FINISHED";
  events: TournamentEvent[];
  // ── design fields pending API support
  coverUrl?: string | null;
  guarantee?: number | null;
  guaranteeCurrency?: string | null;
  prizePool?: number | null;
  entries?: number | null;
  playersLeft?: number | null;
}

/** Event as listed inside a festival page (full schedule row). */
export interface FestivalEvent extends TournamentEvent {
  nameRu: string | null;
  /** All results of the event; `FestivalDetail.results` holds only its top 20 */
  resultsTotal?: number;
  gameType: string | null;
  guarantee: number | null;
  flight: string | null;
  reEntry: boolean | null;
  prizePool: number | null;
  entries: number | null;
}

export interface FestivalResult {
  id: string;
  eventId: string | null;
  eventSlug: string | null;
  position: number | null;
  prize: number | null;
  currency: string | null;
  player: Pick<Player, "slug" | "nameEn" | "nameRu" | "photoUrl" | "flagEmoji">;
}

/** GET /festivals/:slug */
export interface FestivalDetail extends Omit<Festival, "events"> {
  venue: string | null;
  /** IANA zone of the venue; schedule times are shown in it */
  timezone: string | null;
  sourceUrl: string | null;
  events: FestivalEvent[];
  results: FestivalResult[];
  posts: PostSummary[];
}

export interface Event {
  id: string;
  slug: string;
  nameEn: string;
  nameRu: string | null;
  series: string | null;
  location: string | null;
  country: string | null;
  startDate: string | null;
  endDate: string | null;
  buyIn: number | null;
  prizePool: number | null;
  currency: string | null;
  status: "UPCOMING" | "ONGOING" | "FINISHED";
}

export type StreamKind = "PLAYER" | "TOURNAMENT" | "STREAMER";

/** GET /streams — a tracked channel; offline ones keep their last title/thumbnail. */
export interface Stream {
  slug: string;
  kind: StreamKind;
  platform: "TWITCH" | "YOUTUBE";
  /** Twitch login | YouTube "UC…" id | "handle:<x>" while the checker has not resolved it */
  channelId: string;
  /** YouTube @handle (without @) */
  handle: string | null;
  channelName: string;
  avatarUrl: string | null;
  lang: string | null;
  isLive: boolean;
  title: string | null;
  viewerCount: number | null;
  thumbnailUrl: string | null;
  /** YouTube live video id (the embed); null for Twitch and offline */
  videoId: string | null;
  startedAt: string | null;
  player: {
    slug: string;
    nameEn: string;
    nameRu: string | null;
    photoUrl: string | null;
    flagEmoji: string | null;
  } | null;
  festival: {
    slug: string;
    nameEn: string;
    nameRu: string | null;
    coverUrl: string | null;
  } | null;
}

export type StreamRelated =
  | {
      festival: {
        slug: string;
        nameEn: string;
        nameRu: string | null;
        startDate: string | null;
        endDate: string | null;
        location: string | null;
        country: string | null;
        status: "UPCOMING" | "ONGOING" | "FINISHED";
        coverUrl: string | null;
        eventsCount: number;
      };
      players: {
        id: string;
        slug: string;
        nameEn: string;
        nameRu: string | null;
        photoUrl: string | null;
        flagEmoji: string | null;
        totalLive: number | null;
      }[];
    }
  | {
      player: {
        id: string;
        slug: string;
        nameEn: string;
        nameRu: string | null;
        country: string | null;
        flagEmoji: string | null;
        photoUrl: string | null;
        totalLive: number | null;
        bestCash: number | null;
        titles: number | null;
        rank: number | null;
      };
    };

/** GET /streams/:slug — the stream page. */
export interface StreamDetail extends Stream {
  related: StreamRelated | null;
  /** Latest posts of the series/player (≤3) */
  posts: PostSummary[];
  /** Other live streams (≤4), list order */
  alsoLive: Stream[];
}

export interface Subscription {
  id: string;
  userId: string;
  playerId: string | null;
  mediaSourceId: string | null;
  player: {
    id: string;
    slug: string;
    nameEn: string;
    nameRu: string | null;
    photoUrl: string | null;
  } | null;
  mediaSource: {
    id: string;
    slug: string;
    name: string;
    avatarUrl: string | null;
  } | null;
}

export interface Story {
  id: string;
  s3Url: string;
  tgChannelUsername?: string;
  duration: number | null;
  date: string;
  createdAt: string;
  player: {
    slug: string;
    nameEn: string;
    nameRu: string | null;
    photoUrl: string | null;
  } | null;
}

export interface Comment {
  id: string;
  text: string;
  createdAt: string;
  isAuthor: boolean;
  isMine: boolean;
  user: { id: string; name: string | null; image: string | null };
}

export interface CommentsPage {
  items: Comment[];
  nextCursor: string | null;
  total: number;
}
