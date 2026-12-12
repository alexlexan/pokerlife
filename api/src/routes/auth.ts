// api/src/routes/auth.ts — POST /auth/telegram: checks Telegram Login Widget data for NextAuth's Telegram provider
// (web/src/lib/auth.ts). Creates no user: the first authenticated request does that (lib/users.ts resolveUser).
import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import { clientIp, createRateLimiter } from "../lib/feedback";
import { telegramBody, telegramBotId, telegramBotToken, telegramName, verifyTelegramAuth } from "../lib/telegram/verify";
import type { z } from "zod";
import type { telegramAuthSchema, telegramConfigSchema } from "../contracts/accounts";

const router = Router();

/**
 * Failed checks per client IP. The signature is checked first: a valid one always passes (never counted, never
 * blocked), so only junk can hit the limit. The web server calls this route and forwards
 * the proxy-set X-Real-IP when there is one; without it many visitors share the web server's bucket, hence the
 * generous limit — it only caps junk traffic (the HMAC can't be brute-forced), it must not lock everyone out.
 */
export const telegramAuthLimiter = createRateLimiter({ limit: 200, windowMs: 10 * 60_000 });

// GET /auth/telegram/config → {botId}: the web's Telegram buttons call Telegram.Login.auth({bot_id}).
// Public (the bot id is in every Telegram login popup URL anyway); null when Telegram is off.
router.get("/telegram/config", (_req, res) => {
  const body: z.infer<typeof telegramConfigSchema> = { botId: telegramBotId() };
  res.json(body);
});

// POST /auth/telegram {id, first_name, last_name?, username?, photo_url?, auth_date, hash, …} → {id, name, username, photoUrl}
router.post("/telegram", asyncHandler(async (req, res) => {
  const bot = telegramBotToken();
  if (!bot) {
    sendError(res, 503, "telegram_off", "Telegram sign-in is not configured");
    return;
  }
  const parsed = telegramBody.safeParse(req.body);
  const user = parsed.success ? verifyTelegramAuth(parsed.data, bot) : null;
  if (!user) {
    // a failed check: counted per IP; over the limit the answer is 429 instead of the reason
    const ip = clientIp(req.headers, req.socket.remoteAddress);
    if (telegramAuthLimiter.blocked(ip)) {
      sendError(res, 429, "rate_limited", "Too many attempts, try again later");
      return;
    }
    telegramAuthLimiter.hit(ip);
    if (!parsed.success) sendError(res, 400, "invalid_body", "Telegram Login Widget fields: id, first_name, auth_date, hash, …");
    else sendError(res, 401, "invalid_telegram", "Telegram data failed the check or is too old");
    return;
  }
  const body: z.infer<typeof telegramAuthSchema> = {
    id: user.id, name: telegramName(user), username: user.username, photoUrl: user.photoUrl,
  };
  res.json(body);
}));

export default router;
