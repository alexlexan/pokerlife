/**
 * Public API response contracts. Each name becomes an exported type in web/src/types/contracts.d.ts
 * (`npm run contracts` in api or web regenerates it; contracts.test.ts fails while it is stale).
 * A schema used inside another one by identity is emitted as a reference to its name.
 */
import type { z } from "zod";
import {
  eventStatusSchema, platformSchema, playerResultSchema, postCategorySchema, postOriginSchema, streamKindSchema, userLookSchema,
} from "./common";
import { likeToggleSchema, postAuthorSchema, postFestivalSchema, postMediaSourceSchema, postSchema, postStatsSchema, postSummarySchema } from "./posts";
import { monthPlayerSchema, playerDetailSchema, playerFollowersSchema, playerPostSchema, playerSchema, playersCountSchema, playerStreamSchema } from "./players";
import {
  festivalDetailSchema,
  festivalEventSchema,
  festivalResultSchema,
  festivalSchema,
  resultPlayerSchema,
  tournamentEventSchema,
} from "./festivals";
import { eventDetailSchema, eventSchema } from "./events";
import { streamDetailSchema, streamRelatedSchema, streamSchema } from "./streams";
import {
  commentDeletedSchema,
  commentReactBodySchema,
  commentReactionSchema,
  commentReactResultSchema,
  commentReportedSchema,
  commentSchema,
  commentsPageSchema,
} from "./comments";
import {
  newsSitemapPostSchema,
  sitemapChunkSchema,
  sitemapFestivalSchema,
  sitemapPlayerSchema,
  sitemapPostSchema,
  sitemapStreamSchema,
} from "./sitemap";
import {
  checkinSchema, leaderboardSchema, leaderSchema, marketDetailSchema, marketOutcomeSchema, marketSchema, marketsPageSchema,
  marketStakeSchema, marketStatusSchema, myPointsSchema, myStakeSchema, myStakesSchema, stakePlacedSchema,
} from "./markets";
import { myQuizzesSchema, quizDealSchema, quizGameSchema, quizResultSchema, quizSchema } from "./learn";
import {
  learnVideoCardSchema, learnVideoChapterSchema, learnVideoDetailSchema, learnVideoFestivalSchema, learnVideoKindSchema,
  learnVideoLangSchema, learnVideoPlayerSchema, sitemapLearnVideoSchema,
} from "./learnVideos";
import { myCountsSchema, myMarketsSchema, myReferralsSchema, pointsHistoryEntrySchema, pointsHistorySchema, referrerClaimSchema } from "./activity";
import { followItemSchema, followKindSchema, myFollowsSchema, subscriptionNotifySchema } from "./follows";
import { myProfileSchema } from "./profile";
import { accountsSchema, telegramAuthSchema, telegramConfigSchema } from "./accounts";
import {
  channelResultSchema, myNotificationsSchema, notificationChannelsSchema, notificationLocaleSchema, notificationSettingsPatchSchema,
  notificationSettingsSchema, notificationsConfigSchema, notificationTestSchema, pushDevicesSchema,
} from "./notifications";
import { buyBodySchema, buyResultSchema, equipBodySchema, myShopSchema, prizeBlockSchema, shopItemSchema, shopSchema } from "./shop";
import { feedbackCreatedSchema, feedbackScreenshotSchema, siteStatsSchema } from "./site";
import {
  achievementMedalSchema, achievementSchema, achievementSectionSchema, achievementsSchema, achievementTierSchema,
  myAchievementSchema, myAchievementsSchema, noticeLevelSchema, seenAchievementsBodySchema, seenAchievementsSchema,
  unseenAchievementSchema, unseenAchievementsSchema,
} from "./achievements";
import {
  myQuestSchema, myQuestsSchema, questKeySchema, questMarkResultSchema, questMarkSchema, questMarksBodySchema,
  questMarksResultSchema, questMarkStatusSchema, questToggleSchema,
} from "./quests";

export const contracts: Record<string, z.ZodType> = {
  EventStatus: eventStatusSchema,
  StreamKind: streamKindSchema,
  StreamPlatform: platformSchema,
  PostCategory: postCategorySchema,
  PostOrigin: postOriginSchema,
  PlayerResult: playerResultSchema,
  UserLook: userLookSchema,

  PostAuthor: postAuthorSchema,
  PostMediaSource: postMediaSourceSchema,
  PostFestival: postFestivalSchema,
  PostSummary: postSummarySchema,
  Post: postSchema,
  PostStats: postStatsSchema,
  LikeToggle: likeToggleSchema,

  Player: playerSchema,
  MonthPlayer: monthPlayerSchema,
  PlayerPost: playerPostSchema,
  PlayerStream: playerStreamSchema,
  PlayerDetail: playerDetailSchema,
  PlayerFollowers: playerFollowersSchema,
  PlayersCount: playersCountSchema,

  TournamentEvent: tournamentEventSchema,
  Festival: festivalSchema,
  FestivalEvent: festivalEventSchema,
  ResultPlayer: resultPlayerSchema,
  FestivalResult: festivalResultSchema,
  FestivalDetail: festivalDetailSchema,

  Event: eventSchema,
  EventDetail: eventDetailSchema,

  Stream: streamSchema,
  StreamRelated: streamRelatedSchema,
  StreamDetail: streamDetailSchema,

  Comment: commentSchema,
  CommentsPage: commentsPageSchema,
  CommentDeleted: commentDeletedSchema,
  CommentReported: commentReportedSchema,
  CommentReaction: commentReactionSchema,
  CommentReactBody: commentReactBodySchema,
  CommentReactResult: commentReactResultSchema,

  SitemapPost: sitemapPostSchema,
  NewsSitemapPost: newsSitemapPostSchema,
  SitemapChunk: sitemapChunkSchema,
  SitemapPlayer: sitemapPlayerSchema,
  SitemapFestival: sitemapFestivalSchema,
  SitemapStream: sitemapStreamSchema,

  SiteStats: siteStatsSchema,
  FeedbackCreated: feedbackCreatedSchema,
  FeedbackScreenshot: feedbackScreenshotSchema,

  MarketStatus: marketStatusSchema,
  MarketOutcome: marketOutcomeSchema,
  Market: marketSchema,
  MarketsPage: marketsPageSchema,
  MarketStake: marketStakeSchema,
  MarketDetail: marketDetailSchema,
  StakePlaced: stakePlacedSchema,
  MyPoints: myPointsSchema,
  MyProfile: myProfileSchema,
  TelegramAuth: telegramAuthSchema,
  TelegramConfig: telegramConfigSchema,
  AccountsDto: accountsSchema,
  Checkin: checkinSchema,
  MyStake: myStakeSchema,
  MyStakes: myStakesSchema,
  Leader: leaderSchema,
  Leaderboard: leaderboardSchema,
  MyCounts: myCountsSchema,
  MyMarkets: myMarketsSchema,
  MyReferrals: myReferralsSchema,
  PointsHistory: pointsHistorySchema,
  PointsHistoryEntry: pointsHistoryEntrySchema,
  ReferrerClaim: referrerClaimSchema,

  FollowKind: followKindSchema,
  FollowItem: followItemSchema,
  MyFollows: myFollowsSchema,
  SubscriptionNotify: subscriptionNotifySchema,

  NotificationsConfig: notificationsConfigSchema,
  NotificationLocale: notificationLocaleSchema,
  NotificationSettings: notificationSettingsSchema,
  NotificationChannels: notificationChannelsSchema,
  MyNotifications: myNotificationsSchema,
  NotificationSettingsPatch: notificationSettingsPatchSchema,
  PushDevices: pushDevicesSchema,
  ChannelResult: channelResultSchema,
  NotificationTest: notificationTestSchema,

  QuizGame: quizGameSchema,
  QuizDeal: quizDealSchema,
  Quiz: quizSchema,
  QuizResult: quizResultSchema,
  MyQuizzes: myQuizzesSchema,
  LearnVideoKind: learnVideoKindSchema,
  LearnVideoLang: learnVideoLangSchema,
  LearnVideoCard: learnVideoCardSchema,
  LearnVideoChapter: learnVideoChapterSchema,
  LearnVideoPlayer: learnVideoPlayerSchema,
  LearnVideoFestival: learnVideoFestivalSchema,
  LearnVideoDetail: learnVideoDetailSchema,
  SitemapLearnVideo: sitemapLearnVideoSchema,

  ShopItem: shopItemSchema,
  Shop: shopSchema,
  PrizeBlock: prizeBlockSchema,
  MyShop: myShopSchema,
  BuyBody: buyBodySchema,
  BuyResult: buyResultSchema,
  EquipBody: equipBodySchema,

  AchievementSection: achievementSectionSchema,
  AchievementMedal: achievementMedalSchema,
  AchievementTier: achievementTierSchema,
  Achievement: achievementSchema,
  Achievements: achievementsSchema,
  MyAchievement: myAchievementSchema,
  MyAchievements: myAchievementsSchema,
  NoticeLevel: noticeLevelSchema,
  UnseenAchievement: unseenAchievementSchema,
  UnseenAchievements: unseenAchievementsSchema,
  SeenAchievementsBody: seenAchievementsBodySchema,
  SeenAchievements: seenAchievementsSchema,
  QuestKey: questKeySchema,
  QuestMark: questMarkSchema,
  QuestMarksBody: questMarksBodySchema,
  QuestMarkStatus: questMarkStatusSchema,
  QuestMarkResult: questMarkResultSchema,
  QuestMarksResult: questMarksResultSchema,
  MyQuest: myQuestSchema,
  MyQuests: myQuestsSchema,
  QuestToggle: questToggleSchema,
};
