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

/** A private, loopback, link-local or CGNAT address (an internal hop, never a visitor). Strips a port / [v6] brackets. */
function isPrivateAddress(raw: string | undefined): boolean {
  if (!raw) return false;
  let ip = raw.trim();
  const bracket = /^\[([^\]]+)\](?::\d+)?$/.exec(ip);
  if (bracket) ip = bracket[1];
  else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(":"));
  const v4 = ip.toLowerCase().startsWith("::ffff:") ? ip.slice(7) : ip;
  if (/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(v4)) return true;
  return /^(::1|0:0:0:0:0:0:0:1)$/.test(ip) || /^f[cd][0-9a-f]{2}:/i.test(ip) || /^fe[89ab][0-9a-f]:/i.test(ip);
}

/**
 * The visitor's IP for the API's per-IP limit, or null. On granite there is no nginx of ours: the platform ingress
 * appends the visitor's address to x-forwarded-for, so the rightmost public entry is the one to trust (internal hops
 * after it are private and skipped; anything left of it the client wrote itself). Without x-forwarded-for — a proxy
 * of ours that sets x-real-ip (the old nginx stack). Same rule as the API's clientIp (api/src/lib/feedback.ts).
 */
export function visitorIp(headers: Headers): string | null {
  const fwd = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  for (let i = fwd.length - 1; i >= 0; i--) if (!isPrivateAddress(fwd[i])) return fwd[i];
  if (fwd.length) return fwd[0];
  return headers.get("x-real-ip")?.trim() || null;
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
