/**
 * API response types. The public responses come from the zod contracts in api/src/contracts, generated into
 * ./contracts.d.ts (`npm run contracts`); this file re-exports them under the names the app imports.
 * Only shapes not covered by a contract yet are written by hand below.
 */
export type {
  AccountsDto,
  Achievement,
  AchievementMedal,
  AchievementSection,
  AchievementTier,
  Achievements,
  BuyBody,
  BuyResult,
  Checkin,
  Comment,
  CommentDeleted,
  CommentReactBody,
  CommentReactResult,
  CommentReaction,
  CommentReported,
  CommentsPage,
  Event,
  EventDetail,
  EventStatus,
  EquipBody,
  FeedbackCreated,
  FeedbackScreenshot,
  Festival,
  FestivalDetail,
  FestivalEvent,
  FestivalResult,
  FollowItem,
  FollowKind,
  Leader,
  Leaderboard,
  LearnVideoCard,
  LearnVideoChapter,
  LearnVideoDetail,
  LearnVideoKind,
  LearnVideoLang,
  LikeToggle,
  Market,
  MarketDetail,
  MarketOutcome,
  MarketStake,
  MarketStatus,
  MarketsPage,
  MonthPlayer,
  MyAchievement,
  MyAchievements,
  MyCounts,
  MyFollows,
  MyMarkets,
  MyPoints,
  MyProfile,
  MyQuest,
  MyQuests,
  MyReferrals,
  MyShop,
  MyStake,
  MyStakes,
  MyNotifications,
  NoticeLevel,
  NotificationLocale,
  NotificationSettings,
  NotificationSettingsPatch,
  NotificationTest,
  NotificationsConfig,
  PushDevices,
  QuestKey,
  QuestMark,
  QuestMarkResult,
  QuestMarksResult,
  QuestMarkStatus,
  QuestToggle,
  SeenAchievements,
  SeenAchievementsBody,
  UnseenAchievement,
  UnseenAchievements,
  UserLook,
  ChannelResult,
  Player,
  PlayerDetail,
  PlayerFollowers,
  PlayerPost,
  PlayerResult,
  PlayerStream,
  PlayersCount,
  PointsHistory,
  PointsHistoryEntry,
  PostAuthor,
  PostCategory,
  PostStats,
  PostFestival,
  PostMediaSource,
  PostOrigin,
  PrizeBlock,
  MyQuizzes,
  Quiz,
  QuizDeal,
  QuizGame,
  QuizResult,
  ReferrerClaim,
  Shop,
  ShopItem,
  SiteStats,
  StakePlaced,
  Stream,
  StreamDetail,
  StreamKind,
  StreamPlatform,
  StreamRelated,
  SubscriptionNotify,
  TelegramAuth,
  TelegramConfig,
  TournamentEvent,
} from "./contracts";

import type * as C from "./contracts";

/**
 * Post as listed (GET /posts, festival news, player grid). `likedByMe` is not in the response (lists are the same
 * for everyone and cacheable): the client reads it and live counters from GET /posts/stats (lib/engagement.ts).
 */
export type PostSummary = C.PostSummary & { likedByMe?: boolean };

/** GET /posts/:slug — the full post (post page, feed modal). */
export type Post = C.Post;

/** Anything a card or the modal can render: a list summary or a full post. */
export type AnyPost = PostSummary | Post;

export interface Subscription {
  id: string;
  userId: string;
  playerId: string | null;
  mediaSourceId: string | null;
  /** A stream channel without a player (players' channels are followed through the player). */
  streamId: string | null;
  /** The bell on the «Подписки» tab. */
  notify: boolean;
  createdAt: string;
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
