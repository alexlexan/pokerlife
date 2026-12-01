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
  monthEarnings?: number | null;
  followersCount?: number;
  titles?: number;
  city?: string | null;
}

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

export interface Post {
  id: string;
  slug: string;
  category: string;
  text: string | null;
  /** English translation; null until translated */
  textEn?: string | null;
  /** Set for WEB/DATA posts (rewritten news); TG posts keep the headline in the text */
  title?: string | null;
  titleEn?: string | null;
  origin?: "TG" | "WEB" | "DATA";
  sourceUrls?: string[];
  imageCredit?: string | null;
  /** Every player the post is about (besides the TG author in `player`) */
  players?: Array<{ id: string; slug: string; nameEn: string; nameRu: string | null; photoUrl: string | null }>;
  mediaUrls: string[];
  createdAt: string;
  updatedAt?: string;
  likeCount: number;
  likedByMe: boolean;
  commentsCount?: number; // pending API support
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

/** Post as returned inside a player profile (no author block — it is the player). */
export interface PlayerPost {
  id: string;
  slug: string;
  category: string;
  text: string | null;
  textEn?: string | null;
  title?: string | null;
  titleEn?: string | null;
  mediaUrls: string[];
  createdAt: string;
  likeCount: number;
}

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
    platform: "TWITCH" | "YOUTUBE";
    channelId: string;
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
  posts: Post[];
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

export interface Stream {
  id: string;
  channelId: string;
  channelName: string;
  platform: "TWITCH" | "YOUTUBE";
  isLive: boolean;
  title: string | null;
  viewerCount: number | null;
  thumbnailUrl: string | null;
  player: {
    slug: string;
    nameEn: string;
    nameRu: string | null;
    photoUrl: string | null;
    flagEmoji: string | null;
  } | null;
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
