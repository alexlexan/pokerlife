import { z } from "zod";
import { Router, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { forgetUser } from "../lib/users";
import { COMMENT_ERROR_MESSAGES, isKnownMention, validateComment } from "../lib/moderation";
import { commentCountDelta } from "../lib/postDto";
import { optionalAuth, requireAuth, AuthRequest } from "../middleware/auth";
import { requireSyncSecret } from "../middleware/syncSecret";
import { Prisma } from "../generated/prisma/client";
import { sendError } from "../lib/httpError";
import { USER_FACE, publicUser } from "../lib/profile/public-user";
import { COMMENT_REACTIONS, type CommentReactionDto, isCommentEmoji, summarize } from "../lib/comments/reactions";
import { onCommentCreated } from "../lib/achievements/on-daily";
import { recount } from "../lib/achievements/recount";
import { lockUsers } from "../lib/points/referral";

const PAGE_SIZE = 30;
const RATE_LIMIT = { count: 5, windowMs: 60_000 };
const DAY_MS = 24 * 60 * 60_000;
/** Comments one account may post in 24 hours (all posts together). */
const DAILY_LIMIT = 50;
/** The same text (case-insensitive) one account may post in 24 hours — the third copy is spam. */
const DUPLICATE_LIMIT = 2;
/** Reports from this many different established users hide a comment until a moderator looks at it. */
const AUTO_HIDE_REPORTS = 3;
/**
 * Only accounts at least this old count toward the auto-hide: three fresh Google/Telegram sign-ups must not be able
 * to hide any comment. Every report is still stored (and counted in reportCount) for the moderator.
 */
export const REPORTER_MIN_AGE_MS = 7 * DAY_MS;

const commentSelect = {
  id: true,
  text: true,
  createdAt: true,
  userId: true,
  user: { select: { id: true, ...USER_FACE, playerId: true } },
} satisfies Prisma.CommentSelect;

type CommentRow = Prisma.CommentGetPayload<{ select: typeof commentSelect }>;

type Tx = Prisma.TransactionClient;
type Status = "VISIBLE" | "HIDDEN";

/** Moves a post's visible-comment counter for a comment going from `from` to `to` (null = created/deleted). */
async function bumpCommentCount(tx: Tx, postId: string, from: Status | null, to: Status | null) {
  const delta = commentCountDelta(from, to);
  if (delta) await tx.post.update({ where: { id: postId }, data: { commentCount: { increment: delta } } });
}

function toDto(c: CommentRow, viewerId: string | undefined, postPlayerId: string | null, reactions: CommentReactionDto[]) {
  return {
    id: c.id,
    text: c.text,
    createdAt: c.createdAt,
    isAuthor: postPlayerId !== null && c.user.playerId === postPlayerId,
    isMine: viewerId === c.userId,
    user: { id: c.user.id, ...publicUser(c.user) },
    reactions,
  };
}

/** Reactions of these comments: one indexed groupBy, plus the viewer's own rows when signed in. */
async function loadReactions(ids: string[], viewerId: string | undefined) {
  if (!ids.length) return new Map<string, CommentReactionDto[]>();
  const [groups, mine] = await Promise.all([
    prisma.commentReaction.groupBy({ by: ["commentId", "emoji"], where: { commentId: { in: ids } }, _count: true }),
    viewerId
      ? prisma.commentReaction.findMany({ where: { userId: viewerId, commentId: { in: ids } }, select: { commentId: true, emoji: true } })
      : [],
  ]);
  return summarize(groups, mine, ids);
}

async function findPublishedPost(id: string, res: Response) {
  const post = await prisma.post.findFirst({ where: { id, published: true }, select: { id: true, playerId: true } });
  if (!post) sendError(res, 404, "not_found", "Post not found");
  return post;
}

/**
 * Telegram-like @handles in a comment must name someone from this discussion (a commenter of the post)
 * or a player (the post's or any other: people tag players by nickname). Anything else is an ad for a channel or bot.
 */
async function mentionsAllowed(postId: string, handles: string[]): Promise<boolean> {
  const [commenters, players] = await Promise.all([
    prisma.user.findMany({ where: { comments: { some: { postId } } }, select: { name: true, nickname: true } }),
    prisma.player.findMany({
      where: {
        OR: handles.flatMap((h) => [
          { nameEn: { startsWith: h.replace(/_/g, " "), mode: "insensitive" as const } },
          { nameRu: { startsWith: h, mode: "insensitive" as const } },
          // aliases is a text[]: no case-insensitive match, so ask for the usual spellings
          { aliases: { hasSome: [h, h[0].toUpperCase() + h.slice(1), h.toUpperCase()] } },
          { tgChannel: { contains: h, mode: "insensitive" as const } },
        ]),
      },
      select: { nameEn: true, nameRu: true, aliases: true, tgChannel: true },
      take: 50,
    }),
  ]);
  const names = [
    ...commenters.flatMap((u) => [u.nickname ?? "", u.name ?? ""]),
    ...players.flatMap((p) => [p.nameEn, p.nameRu ?? "", ...p.aliases, p.tgChannel?.replace(/^.*[/@]/, "") ?? ""]),
  ].filter(Boolean);
  return handles.every((h) => isKnownMention(h, names));
}

// ── /posts/:id/comments ─────────────────────────────────────────────────────
export const postCommentsRouter = Router();

// GET /posts/:id/comments?cursor=&limit= — oldest first
postCommentsRouter.get("/:id/comments", optionalAuth, asyncHandler(async (req: AuthRequest, res) => {
  const post = await findPublishedPost(req.params.id as string, res);
  if (!post) return;
  const take = Math.max(1, Math.min(Number(req.query.limit) || PAGE_SIZE, 100));
  const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;
  const where = { postId: post.id, status: "VISIBLE" as const };

  const [rows, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: take + 1,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: commentSelect,
    }),
    prisma.comment.count({ where }),
  ]);
  const page = rows.slice(0, take);
  const reactions = await loadReactions(page.map((c) => c.id), req.userId);
  res.json({
    items: page.map((c) => toDto(c, req.userId, post.playerId, reactions.get(c.id) ?? [])),
    nextCursor: rows.length > take ? page[page.length - 1].id : null,
    total,
  });
}));

// POST /posts/:id/comments { text }
postCommentsRouter.post("/:id/comments", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) {
    sendError(res, 403, "banned", "You are banned from commenting");
    return;
  }
  const checked = validateComment((req.body as { text?: unknown } | undefined)?.text);
  if (!checked.ok) {
    sendError(res, 400, checked.error, COMMENT_ERROR_MESSAGES[checked.error]);
    return;
  }
  const post = await findPublishedPost(req.params.id as string, res);
  if (!post) return;
  if (checked.handles.length && !(await mentionsAllowed(post.id, checked.handles))) {
    sendError(res, 400, "mention", COMMENT_ERROR_MESSAGES.mention);
    return;
  }

  // The limits are counted and the comment created under a lock on the author's row: parallel requests of one user
  // queue up, so 50 simultaneous POSTs can no longer all see "0 recent" and all pass. FOR UPDATE (not NO KEY UPDATE):
  // «Первое слово» locks the row FOR UPDATE after the inserts' KEY SHARE — a weaker first lock would deadlock two posts.
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "User" WHERE id = ${req.userId!} FOR UPDATE`;
    const now = Date.now();
    const [recent, today, copies] = await Promise.all([
      tx.comment.count({ where: { userId: req.userId!, createdAt: { gte: new Date(now - RATE_LIMIT.windowMs) } } }),
      tx.comment.count({ where: { userId: req.userId!, createdAt: { gte: new Date(now - DAY_MS) } } }),
      tx.comment.count({
        where: { userId: req.userId!, createdAt: { gte: new Date(now - DAY_MS) }, text: { equals: checked.text, mode: "insensitive" } },
      }),
    ]);
    if (recent >= RATE_LIMIT.count) return { ok: false as const, error: [429, "rate_limited", "Too many comments — try again in a minute"] as const };
    if (today >= DAILY_LIMIT) return { ok: false as const, error: [429, "daily_limit", COMMENT_ERROR_MESSAGES.daily_limit] as const };
    if (copies >= DUPLICATE_LIMIT) return { ok: false as const, error: [400, "duplicate", COMMENT_ERROR_MESSAGES.duplicate] as const };
    const created = await tx.comment.create({
      data: { postId: post.id, userId: req.userId!, text: checked.text },
      select: commentSelect,
    });
    await bumpCommentCount(tx, post.id, null, "VISIBLE");
    await onCommentCreated(tx, { userId: req.userId!, now: new Date() }); // «Первое слово»: the author's row is locked above
    return { ok: true as const, comment: created };
  });
  if (!outcome.ok) {
    const [status, code, message] = outcome.error;
    sendError(res, status, code, message);
    return;
  }
  const comment = outcome.comment;
  res.status(201).json(toDto(comment, req.userId, post.playerId, []));
}));

// ── /comments/:id ───────────────────────────────────────────────────────────
export const commentsRouter = Router();

// DELETE /comments/:id — author, editor or admin
commentsRouter.delete("/:id", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const comment = await prisma.comment.findUnique({ where: { id }, select: { userId: true } });
  if (!comment) {
    sendError(res, 404, "not_found", "Comment not found");
    return;
  }
  const isModerator = req.userRole === "ADMIN" || req.userRole === "EDITOR";
  if (comment.userId !== req.userId && !isModerator) {
    sendError(res, 403, "forbidden", "Forbidden");
    return;
  }
  try {
    await prisma.$transaction(async (tx) => {
      // DELETE … RETURNING: the status as it was at deletion, after any parallel hide committed
      const row = await tx.comment.delete({ where: { id }, select: { postId: true, status: true } });
      await bumpCommentCount(tx, row.postId, row.status, null);
    });
  } catch (e) {
    // Deleted in parallel — the counter was moved by that request
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025")) throw e;
  }
  res.json({ deleted: true });
}));

// POST /comments/:id/report — one report per user; enough reports hide the comment
commentsRouter.post("/:id/report", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const commentId = req.params.id as string;
  const comment = await prisma.comment.findUnique({ where: { id: commentId }, select: { userId: true } });
  if (!comment) {
    sendError(res, 404, "not_found", "Comment not found");
    return;
  }
  if (comment.userId === req.userId) {
    sendError(res, 400, "own_comment", "You cannot report your own comment");
    return;
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.commentReport.create({ data: { commentId, userId: req.userId! } });
      const updated = await tx.comment.update({
        where: { id: commentId },
        data: { reportCount: { increment: 1 } },
        select: { reportCount: true, postId: true },
      });
      const established = updated.reportCount >= AUTO_HIDE_REPORTS
        ? await tx.commentReport.count({
            where: { commentId, user: { createdAt: { lte: new Date(Date.now() - REPORTER_MIN_AGE_MS) } } },
          })
        : 0;
      if (established >= AUTO_HIDE_REPORTS) {
        // Conditional update: only an actual VISIBLE → HIDDEN change moves the counter
        const hid = await tx.comment.updateMany({ where: { id: commentId, status: "VISIBLE" }, data: { status: "HIDDEN" } });
        if (hid.count) await bumpCommentCount(tx, updated.postId, "VISIBLE", "HIDDEN");
      }
    });
  } catch (e) {
    // Already reported by this user — idempotent
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
  }
  res.json({ reported: true });
}));

// POST /comments/:id/reactions { emoji, on } — sets my reaction to the wanted state (idempotent: a retry or a second
// tab sending the same state changes nothing); returns the comment's reactions
commentsRouter.post("/:id/reactions", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) {
    sendError(res, 403, "banned", "You are banned from commenting");
    return;
  }
  const body = (req.body ?? {}) as { emoji?: unknown; on?: unknown };
  if (!isCommentEmoji(body.emoji)) {
    sendError(res, 400, "bad_emoji", "Unknown reaction");
    return;
  }
  if (typeof body.on !== "boolean") {
    sendError(res, 400, "invalid_body", "on must be true or false");
    return;
  }
  const { emoji, on } = body;
  const commentId = req.params.id as string;
  // Same visibility as GET /posts/:id/comments: a visible comment of a published post
  const comment = await prisma.comment.findFirst({
    where: { id: commentId, status: "VISIBLE", post: { published: true } },
    select: { userId: true },
  });
  if (!comment) {
    sendError(res, 404, "not_found", "Comment not found");
    return;
  }
  if (comment.userId === req.userId) {
    sendError(res, 403, "own_comment", "You cannot react to your own comment");
    return;
  }
  const key = { commentId, userId: req.userId!, emoji };
  const authorId = comment.userId;
  // only ❤️ counts for the author's «Душа компании» (lib/achievements/counters.ts countSoul)
  const like = emoji === COMMENT_REACTIONS[0];
  if (on) {
    try {
      await prisma.$transaction(async (tx) => {
        // The insert below takes KEY SHARE on the reactor's row; for ❤️ the recount also takes FOR UPDATE on the
        // author's — so then both rows in id order first: two people liking each other at once must not deadlock.
        // Another emoji touches only the reactor's row, so it locks only that one.
        await lockUsers(tx, like ? [req.userId!, authorId] : [req.userId!]);
        // skipDuplicates (ON CONFLICT DO NOTHING): already on (a retry, another tab) is the wanted state, and a
        // unique violation would abort the transaction
        const { count } = await tx.commentReaction.createMany({ data: [key], skipDuplicates: true });
        if (count > 0 && like) await recount(tx, "soul", authorId); // «Душа компании» of the author
      });
    } catch (e) {
      // P2003: the comment was deleted after the check above
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") {
        sendError(res, 404, "not_found", "Comment not found");
        return;
      }
      throw e;
    }
  } else {
    await prisma.commentReaction.deleteMany({ where: key });
  }
  const reactions = await loadReactions([commentId], req.userId);
  res.json({ reactions: reactions.get(commentId) ?? [] });
}));

// ── /moderation (x-sync-secret, until the admin panel exists) ───────────────
export const moderationRouter = Router();
moderationRouter.use(requireSyncSecret);

// POST /moderation/comments/:id/hide { hidden: boolean }
moderationRouter.post("/comments/:id/hide", asyncHandler(async (req, res) => {
  // a real boolean only: the string "false" must not hide a comment (no body / no field = hide, as before)
  const parsed = z.object({ hidden: z.boolean().optional() }).safeParse(req.body ?? {});
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "hidden must be true or false");
    return;
  }
  const hidden = parsed.data.hidden !== false;
  const id = req.params.id as string;
  const to: Status = hidden ? "HIDDEN" : "VISIBLE";
  const found = await prisma.$transaction(async (tx) => {
    const row = await tx.comment.findUnique({ where: { id }, select: { postId: true } });
    if (!row) return false;
    // Conditional update: only an actual status change (two statuses → the other one) moves the counter
    const changed = await tx.comment.updateMany({ where: { id, status: { not: to } }, data: { status: to } });
    if (!hidden) await tx.comment.updateMany({ where: { id }, data: { reportCount: 0 } });
    if (changed.count) await bumpCommentCount(tx, row.postId, hidden ? "VISIBLE" : "HIDDEN", to);
    return true;
  });
  if (!found) {
    sendError(res, 404, "not_found", "Comment not found");
    return;
  }
  res.json({ ok: true, hidden });
}));

// POST /moderation/users/ban { email | userId | telegramUsername (with or without @), banned: boolean }
// One identifier is enough (email, then userId, then telegramUsername); a Telegram-only user has no email.
moderationRouter.post("/users/ban", asyncHandler(async (req, res) => {
  // `banned` a real boolean only: the string "false" used to ban (any non-empty string is truthy)
  const parsed = z.object({ banned: z.boolean().optional() }).passthrough().safeParse(req.body ?? {});
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "banned must be true or false");
    return;
  }
  const { email: rawEmail, userId: rawId, telegramUsername: rawTg, banned = true } = parsed.data as {
    email?: unknown; userId?: unknown; telegramUsername?: unknown; banned?: boolean;
  };
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const email = text(rawEmail);
  const userId = text(rawId);
  const tgUsername = text(rawTg).replace(/^@/, "");
  if (!email && !userId && !tgUsername) {
    sendError(res, 400, "invalid_body", "email, userId or telegramUsername required");
    return;
  }
  let user: { id: string } | null;
  if (email || userId) {
    user = await prisma.user.findUnique({ where: email ? { email } : { id: userId }, select: { id: true } });
  } else {
    // not unique in the DB (Telegram usernames change hands): refuse to guess
    const found = await prisma.user.findMany({
      where: { telegramUsername: { equals: tgUsername, mode: "insensitive" } }, select: { id: true }, take: 2,
    });
    if (found.length > 1) {
      sendError(res, 409, "ambiguous", "Several accounts have this Telegram username: ban by userId");
      return;
    }
    user = found[0] ?? null;
  }
  if (!user) {
    sendError(res, 404, "not_found", "User not found");
    return;
  }
  await prisma.user.update({ where: { id: user.id }, data: { bannedAt: banned ? new Date() : null } });
  forgetUser(user.id);
  res.json({ ok: true, banned });
}));

// POST /moderation/players/:slug/account { email | null } — links a player to their site account («Автор» badge).
// Atomic: an unknown email (404) or an account already linked to another player (409) changes nothing.
moderationRouter.post("/players/:slug/account", asyncHandler(async (req, res) => {
  const { email: raw } = (req.body ?? {}) as { email?: unknown };
  if (raw !== null && (typeof raw !== "string" || !raw.trim())) {
    sendError(res, 400, "invalid_body", "email must be an email string, or null to unlink");
    return;
  }
  // trimmed, not case-folded: User.email is stored as Google sends it (lib/users.ts)
  const email = raw === null ? null : (raw as string).trim();
  const player = await prisma.player.findUnique({ where: { slug: req.params.slug as string }, select: { id: true } });
  if (!player) {
    sendError(res, 404, "not_found", "Player not found");
    return;
  }
  const outcome = await prisma.$transaction(async (tx) => {
    const user = email
      ? await tx.user.findUnique({ where: { email }, select: { id: true, playerId: true } })
      : null;
    if (email && !user) return "no_user" as const;
    if (user?.playerId && user.playerId !== player.id) return "taken" as const;
    // the player's other account (if any) loses the link; this one keeps or gets it
    await tx.user.updateMany({
      where: { playerId: player.id, ...(user ? { id: { not: user.id } } : {}) },
      data: { playerId: null },
    });
    if (user && user.playerId !== player.id) {
      await tx.user.update({ where: { id: user.id }, data: { playerId: player.id } });
    }
    return "ok" as const;
  });
  if (outcome === "no_user") {
    sendError(res, 404, "not_found", "User not found — the player must sign in once first");
    return;
  }
  if (outcome === "taken") {
    sendError(res, 409, "conflict", "This account is linked to another player — unlink it there first");
    return;
  }
  res.json({ ok: true, linked: email });
}));
