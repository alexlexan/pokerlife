// api/src/routes/me-accounts.ts — the «Аккаунты» card on /me: linked Google / Telegram / X.
// No merges: an account linked to another user is 409 account_taken — except an empty Telegram-only account
// (isEmptyTelegramAccount), which linking replaces. Banned users may still link/unlink.
import { Router, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import { forgetUser } from "../lib/users";
import type { AuthRequest } from "../middleware/auth";
import { Prisma } from "../generated/prisma/client";
import { LINK_MAX_AGE_SEC, telegramBody, telegramBotToken, verifyTelegramAuth } from "../lib/telegram/verify";
import type { accountsSchema } from "../contracts/accounts";
import { recount } from "../lib/achievements/recount";
import { lockUsers } from "../lib/points/referral";

const router = Router();

const SELECT = {
  googleId: true, email: true, name: true, telegramId: true, telegramUsername: true, xId: true, xUsername: true,
} as const;
type AccountRow = Prisma.UserGetPayload<{ select: typeof SELECT }>;

function toDto(u: AccountRow): z.infer<typeof accountsSchema> {
  return {
    google: u.googleId ? { email: u.email } : null,
    telegram: u.telegramId ? { username: u.telegramUsername, name: u.name } : null,
    x: u.xId ? { username: u.xUsername } : null,
  };
}

const loadDto = async (userId: string) => toDto(await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: SELECT }));

/** What decides whether the current holder of a Telegram id may be replaced (POST /me/accounts/telegram). */
const HOLDER_SELECT = {
  id: true, googleId: true, nickname: true, playerId: true, role: true, bannedAt: true,
  _count: {
    select: {
      likes: true, subscriptions: true, comments: true, reports: true, feedback: true, stakes: true, referrals: true,
      pointsEntries: { where: { reason: { not: "SIGNUP" } } },
    },
  },
} as const satisfies Prisma.UserSelect;
type Holder = Prisma.UserGetPayload<{ select: typeof HOLDER_SELECT }>;

/**
 * A Telegram-only account nobody would miss: no Google, nickname, player link, role or ban, and no activity
 * (comments, likes, subscriptions, reports, feedback, predictions, invited friends, points beyond the signup bonus).
 * Deleting it cascades only its SIGNUP points entries.
 */
export function isEmptyTelegramAccount(h: Holder): boolean {
  return !h.googleId && !h.nickname && !h.playerId && h.role === "USER" && !h.bannedAt && Object.values(h._count).every((n) => n === 0);
}

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Links an X account to the user: 409 when another user has it, else writes it (refreshing the username). Null after a 409. */
async function linkX(res: Response, userId: string, x: { id: string; username: string }) {
  const owner = await prisma.user.findUnique({ where: { xId: x.id }, select: { id: true } });
  if (owner && owner.id !== userId) {
    sendError(res, 409, "account_taken", "This account is linked to another PokerLoop user");
    return null;
  }
  try {
    return toDto(await prisma.user.update({ where: { id: userId }, data: { xId: x.id, xUsername: x.username }, select: SELECT }));
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
    sendError(res, 409, "account_taken", "This account is linked to another PokerLoop user");
    return null;
  }
}

// GET /me/accounts → {google: {email} | null, telegram: {username, name} | null, x: {username} | null}
router.get("/accounts", asyncHandler(async (req: AuthRequest, res) => {
  res.json(await loadDto(req.userId!));
}));

// POST /me/accounts/telegram {Telegram Login Widget fields} → the accounts DTO
router.post("/accounts/telegram", asyncHandler(async (req: AuthRequest, res) => {
  const bot = telegramBotToken();
  if (!bot) {
    sendError(res, 503, "telegram_off", "Telegram is not configured");
    return;
  }
  const parsed = telegramBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "Telegram Login Widget fields: id, first_name, auth_date, hash, …");
    return;
  }
  const tg = verifyTelegramAuth(parsed.data, bot, Date.now(), LINK_MAX_AGE_SEC);
  if (!tg) {
    sendError(res, 401, "invalid_telegram", "Telegram data failed the check or is too old");
    return;
  }
  const userId = req.userId!;
  const holder = await prisma.user.findUnique({ where: { telegramId: tg.id }, select: HOLDER_SELECT });
  if (holder?.id === userId) {
    res.json(await loadDto(userId));
    return;
  }
  if (holder && !isEmptyTelegramAccount(holder)) {
    sendError(res, 409, "account_taken", "This account is linked to another PokerLoop user");
    return;
  }
  try {
    const row = await prisma.$transaction(async (tx) => {
      // my row FOR UPDATE first: the recount locks it FOR UPDATE, and a weaker lock taken before (the update's) would
      // deadlock against a parallel transaction holding KEY SHARE on it (a stake's ledger insert)
      await lockUsers(tx, [userId]);
      // an empty Telegram-first sign-up (or the account a Telegram session made after an unlink): drop it, take its id
      if (holder) await tx.user.delete({ where: { id: holder.id } });
      const linked = await tx.user.update({ where: { id: userId }, data: { telegramId: tg.id, telegramUsername: tg.username }, select: SELECT });
      await recount(tx, "insider", userId); // «Свой человек»: this user's row is locked above
      return linked;
    });
    if (holder) forgetUser(holder.id);
    forgetUser(userId);
    res.json(toDto(row));
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
    sendError(res, 409, "account_taken", "This account is linked to another PokerLoop user");
  }
}));

// DELETE /me/accounts/telegram → the accounts DTO; 400 last_login when Telegram is the only sign-in,
// 400 current_login when this session signed in with Telegram (its next request would create a new account).
router.delete("/accounts/telegram", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: SELECT });
  if (!u.telegramId) {
    res.json(toDto(u));
    return;
  }
  if (!u.googleId) {
    sendError(res, 400, "last_login", "Telegram is the only sign-in method of this account");
    return;
  }
  if (req.authProvider === "telegram") {
    sendError(res, 400, "current_login", "Signed in with Telegram: sign in with Google to unlink it");
    return;
  }
  const row = await prisma.user.update({ where: { id: userId }, data: { telegramId: null, telegramUsername: null }, select: SELECT });
  forgetUser(userId); // a cached Telegram session must not resolve to this user any more
  res.json(toDto(row));
}));

/** fetch used for api.x.com; tests replace it. */
let xFetch: typeof fetch = (...args) => fetch(...args);
/** For tests: null restores the real fetch. */
export function setXFetch(f: typeof fetch | null) {
  xFetch = f ?? ((...args) => fetch(...args));
}

const xBody = z.object({ accessToken: z.string().min(1).max(4096) });
const xMe = z.object({ data: z.object({ id: z.string().regex(/^\d{1,25}$/), username: z.string().min(1).max(50) }) });

/** The X account behind a user access token (web/src/app/api/link/x/callback), or null. The token is not stored. */
async function readXUser(accessToken: string) {
  try {
    const r = await xFetch("https://api.x.com/2/users/me", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) {
      console.warn(`[accounts] api.x.com/2/users/me → ${r.status}`);
      return null;
    }
    const parsed = xMe.safeParse(await r.json());
    return parsed.success ? parsed.data.data : null;
  } catch (e) {
    console.warn("[accounts] api.x.com/2/users/me failed:", e instanceof Error ? e.message : e);
    return null;
  }
}

// POST /me/accounts/x {accessToken} → the accounts DTO; 502 x_failed, 409 account_taken
router.post("/accounts/x", asyncHandler(async (req: AuthRequest, res) => {
  const parsed = xBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "accessToken required");
    return;
  }
  const x = await readXUser(parsed.data.accessToken);
  if (!x) {
    sendError(res, 502, "x_failed", "Could not read the X account");
    return;
  }
  const dto = await linkX(res, req.userId!, x);
  if (dto) res.json(dto);
}));

// DELETE /me/accounts/x → the accounts DTO
router.delete("/accounts/x", asyncHandler(async (req: AuthRequest, res) => {
  const row = await prisma.user.update({ where: { id: req.userId! }, data: { xId: null, xUsername: null }, select: SELECT });
  res.json(toDto(row));
}));

export default router;
