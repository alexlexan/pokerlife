// api/src/routes/auth.ts — POST /auth/telegram: checks Telegram Login Widget data for NextAuth's Telegram provider
// (web/src/lib/auth.ts). Creates no user: the first authenticated request does that (lib/users.ts resolveUser).
import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import { clientIp, createRateLimiter } from "../lib/feedback";
import { telegramBody, telegramBotToken, telegramName, verifyTelegramAuth } from "../lib/telegram/verify";
import type { z } from "zod";
import type { telegramAuthSchema } from "../contracts/accounts";

const router = Router();

/**
 * Failed checks per client IP (successful sign-ins are not counted). The web server calls this route, so it should
 * pass the visitor's IP in X-Real-IP; otherwise every visitor shares the web server's IP.
 */
export const telegramAuthLimiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });

// POST /auth/telegram {id, first_name, last_name?, username?, photo_url?, auth_date, hash, …} → {id, name, username, photoUrl}
router.post("/telegram", asyncHandler(async (req, res) => {
  const bot = telegramBotToken();
  if (!bot) {
    sendError(res, 503, "telegram_off", "Telegram sign-in is not configured");
    return;
  }
  const ip = clientIp(req.headers, req.socket.remoteAddress);
  if (telegramAuthLimiter.blocked(ip)) {
    sendError(res, 429, "rate_limited", "Too many attempts, try again later");
    return;
  }
  const parsed = telegramBody.safeParse(req.body);
  if (!parsed.success) {
    telegramAuthLimiter.hit(ip);
    sendError(res, 400, "invalid_body", "Telegram Login Widget fields: id, first_name, auth_date, hash, …");
    return;
  }
  const user = verifyTelegramAuth(parsed.data, bot);
  if (!user) {
    telegramAuthLimiter.hit(ip);
    sendError(res, 401, "invalid_telegram", "Telegram data failed the check or is too old");
    return;
  }
  const body: z.infer<typeof telegramAuthSchema> = {
    id: user.id, name: telegramName(user), username: user.username, photoUrl: user.photoUrl,
  };
  res.json(body);
}));

export default router;
