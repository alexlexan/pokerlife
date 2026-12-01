/**
 * Public API response contracts. Each name becomes an exported type in web/src/types/contracts.d.ts
 * (`npm run contracts` in api or web regenerates it; contracts.test.ts fails while it is stale).
 * A schema used inside another one by identity is emitted as a reference to its name.
 */
import type { z } from "zod";
import { eventStatusSchema, platformSchema, playerResultSchema, postCategorySchema, postOriginSchema, streamKindSchema } from "./common";
import { likeToggleSchema, postAuthorSchema, postLikesSchema, postMediaSourceSchema, postSchema, postSummarySchema } from "./posts";
import { monthPlayerSchema, playerDetailSchema, playerPostSchema, playerSchema, playerStreamSchema } from "./players";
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
import { commentDeletedSchema, commentReportedSchema, commentSchema, commentsPageSchema } from "./comments";
import {
  newsSitemapPostSchema,
  sitemapChunkSchema,
  sitemapFestivalSchema,
  sitemapPlayerSchema,
  sitemapPostSchema,
  sitemapStreamSchema,
} from "./sitemap";

export const contracts: Record<string, z.ZodType> = {
  EventStatus: eventStatusSchema,
  StreamKind: streamKindSchema,
  StreamPlatform: platformSchema,
  PostCategory: postCategorySchema,
  PostOrigin: postOriginSchema,
  PlayerResult: playerResultSchema,

  PostAuthor: postAuthorSchema,
  PostMediaSource: postMediaSourceSchema,
  PostSummary: postSummarySchema,
  Post: postSchema,
  PostLikes: postLikesSchema,
  LikeToggle: likeToggleSchema,

  Player: playerSchema,
  MonthPlayer: monthPlayerSchema,
  PlayerPost: playerPostSchema,
  PlayerStream: playerStreamSchema,
  PlayerDetail: playerDetailSchema,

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

  SitemapPost: sitemapPostSchema,
  NewsSitemapPost: newsSitemapPostSchema,
  SitemapChunk: sitemapChunkSchema,
  SitemapPlayer: sitemapPlayerSchema,
  SitemapFestival: sitemapFestivalSchema,
  SitemapStream: sitemapStreamSchema,
};
