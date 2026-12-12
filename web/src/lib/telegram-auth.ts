import type { TelegramAuth } from "@/types/api";

/** What the NextAuth `telegram` provider's authorize returns (lib/auth.ts): `id` is the Telegram user id. */
export type TelegramSignInUser = { id: string; name: string; image: string | null; username: string | null };

/** Fields NextAuth's signIn() adds to the credentials body; the rest is the Telegram Login Widget data. */
const NEXTAUTH_FIELDS = new Set(["csrfToken", "callbackUrl", "redirect", "redirectTo"]);

/**
 * The widget fields out of the credentials body. Unknown widget fields stay: Telegram signs every field it sends,
 * so the API's hash check needs them all.
 */
export function telegramFields(body: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(body)) if (!NEXTAUTH_FIELDS.has(k) && typeof v === "string") out[k] = v;
  return out;
}

/** The visitor's IP as the edge passed it (x-real-ip, else the first x-forwarded-for hop), or null. */
export function visitorIp(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first || null;
}

/**
 * Checks the widget data on the API (POST /auth/telegram — only the API holds the bot token) and returns the user,
 * or null. The API rate-limits failed checks per IP, so the visitor's IP goes in X-Real-IP: this runs on the web
 * server, whose own IP would otherwise put every visitor in one bucket.
 */
export async function telegramAuthorize(
  body: Record<string, unknown>,
  ip: string | null,
  apiBase: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TelegramSignInUser | null> {
  const fields = telegramFields(body);
  if (!fields.id || !fields.hash) return null;
  try {
    const res = await fetchImpl(`${apiBase}/auth/telegram`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(ip ? { "X-Real-IP": ip } : {}) },
      body: JSON.stringify(fields),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const u = (await res.json()) as Partial<TelegramAuth>;
    if (typeof u.id !== "string" || !u.id) return null;
    return { id: u.id, name: u.name ?? "", image: u.photoUrl ?? null, username: u.username ?? null };
  } catch {
    return null;
  }
}
