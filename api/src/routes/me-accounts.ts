// api/src/routes/me-accounts.ts — the «Аккаунты» card on /me: linked Google / Telegram / X.
// No automatic merges: an account linked to another user is 409 account_taken. Banned users may still link/unlink.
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

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/**
 * Links `field = id` to the user: 409 when another user has it, the DTO as is when it's already this user's
 * (with `extra` refreshed), else writes it. Returns null after sending a 409.
 */
async function link(
  res: Response,
  userId: string,
  field: "telegramId" | "xId",
  id: string,
  extra: Prisma.UserUpdateInput,
  refreshWhenMine: boolean,
) {
  const where: Prisma.UserWhereUniqueInput = field === "telegramId" ? { telegramId: id } : { xId: id };
  const owner = await prisma.user.findUnique({ where, select: { id: true } });
  if (owner && owner.id !== userId) {
    sendError(res, 409, "account_taken", "This account is linked to another PokerLife user");
    return null;
  }
  if (owner && !refreshWhenMine) return loadDto(userId);
  try {
    return toDto(await prisma.user.update({ where: { id: userId }, data: { [field]: id, ...extra }, select: SELECT }));
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
    sendError(res, 409, "account_taken", "This account is linked to another PokerLife user");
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
  const dto = await link(res, req.userId!, "telegramId", tg.id, { telegramUsername: tg.username }, false);
  if (dto) res.json(dto);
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
  const dto = await link(res, req.userId!, "xId", x.id, { xUsername: x.username }, true);
  if (dto) res.json(dto);
}));

// DELETE /me/accounts/x → the accounts DTO
router.delete("/accounts/x", asyncHandler(async (req: AuthRequest, res) => {
  const row = await prisma.user.update({ where: { id: req.userId! }, data: { xId: null, xUsername: null }, select: SELECT });
  res.json(toDto(row));
}));

export default router;
