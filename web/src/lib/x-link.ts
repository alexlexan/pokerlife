// Linking X (OAuth 2.0 + PKCE) for the «Аккаунты» card: app/api/link/x/start and /callback.
// Client id and secret stay on the web server; the API reads the X account with the user's access token
// (POST /me/accounts/x) and does not store the token.
import { createHash, randomBytes } from "node:crypto";
import { hasLocale } from "next-intl";
import { localePrefix, prefixOf } from "@/i18n/paths";
import { routing } from "@/i18n/routing";
import { safePath } from "@/shared/lib/safe-path";

export const X_LINK_COOKIE = "x_link";
/** The cookie only travels to the link routes. */
export const X_LINK_COOKIE_PATH = "/api/link/x";
export const X_LINK_COOKIE_TTL = 600;
export const X_CALLBACK_PATH = "/api/link/x/callback";

const DEFAULT_RETURN = "/me";

/** The return path of a link flow: a same-site path (shared safePath), else /me. */
export const linkReturn = (raw: string | null | undefined): string => safePath(raw, DEFAULT_RETURN);

/**
 * Where the callback goes when its cookie is gone (expired, other browser): /me in next-intl's NEXT_LOCALE cookie
 * locale, else in the locale of the page the visitor came from (Referer on our origin), else /me (the middleware picks the language).
 */
export function fallbackReturn(referer: string | null, localeCookie: string | undefined, origin: string): string {
  if (hasLocale(routing.locales, localeCookie)) return `${localePrefix(localeCookie)}${DEFAULT_RETURN}`;
  if (referer) {
    try {
      const u = new URL(referer);
      if (u.origin === origin) return `${prefixOf(u.pathname)}${DEFAULT_RETURN}`;
    } catch {
      /* not a URL */
    }
  }
  return DEFAULT_RETURN;
}

/** `ret` with `key=value` added to its query. */
export function returnWith(ret: string, key: string, value: string): string {
  return `${ret}${ret.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;
}

/** The sign-in page in the locale of `ret` (/ru/… → /ru/sign-in), coming back to `ret`. */
export function signInPath(ret: string): string {
  const prefix = prefixOf(ret);
  return `${prefix}/sign-in?callbackUrl=${encodeURIComponent(ret)}`;
}

const b64url = (buf: Buffer) => buf.toString("base64url");

/** PKCE S256 challenge of a verifier (RFC 7636). */
export function challengeFor(verifier: string): string {
  return b64url(createHash("sha256").update(verifier).digest());
}

/** A fresh `state` and PKCE verifier. */
export function newLinkSecrets() {
  return { state: b64url(randomBytes(16)), verifier: b64url(randomBytes(32)) };
}

export function authorizeUrl(p: { clientId: string; redirectUri: string; state: string; challenge: string }): string {
  const q = new URLSearchParams({
    response_type: "code",
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    scope: "users.read tweet.read",
    state: p.state,
    code_challenge: p.challenge,
    code_challenge_method: "S256",
  });
  return `https://x.com/i/oauth2/authorize?${q.toString().replace(/\+/g, "%20")}`;
}

export type LinkCookie = { state: string; verifier: string; ret: string };

export function encodeLinkCookie(c: LinkCookie): string {
  return b64url(Buffer.from(JSON.stringify(c)));
}

/** The cookie's state, verifier and (re-checked) return path, or null. */
export function decodeLinkCookie(raw: string | undefined): LinkCookie | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<LinkCookie>;
    if (typeof c.state !== "string" || !c.state || typeof c.verifier !== "string" || !c.verifier) return null;
    return { state: c.state, verifier: c.verifier, ret: linkReturn(typeof c.ret === "string" ? c.ret : null) };
  } catch {
    return null;
  }
}

/**
 * The site's public origin: AUTH_URL || NEXTAUTH_URL (behind the edge the request's own URL is the container's),
 * else the request's origin (local dev).
 */
export function publicOrigin(env: Record<string, string | undefined>, requestOrigin: string): string {
  const raw = env.AUTH_URL || env.NEXTAUTH_URL;
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      /* fall through */
    }
  }
  return requestOrigin;
}

/** `?error=` from X → our link_error code. */
export const linkErrorCode = (xError: string) => (xError === "access_denied" ? "cancelled" : "x_failed");

/** Client id + secret when X linking is configured, else null. */
export function xCredentials(env: Record<string, string | undefined>) {
  return env.X_CLIENT_ID && env.X_CLIENT_SECRET ? { clientId: env.X_CLIENT_ID, clientSecret: env.X_CLIENT_SECRET } : null;
}

/** Trades the authorization code for the user's access token (confidential client: Basic auth), or null. */
export async function exchangeCode(
  p: { code: string; verifier: string; redirectUri: string; clientId: string; clientSecret: string },
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const res = await fetchImpl("https://api.x.com/2/oauth2/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${p.clientId}:${p.clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: p.code,
        redirect_uri: p.redirectUri,
        code_verifier: p.verifier,
        client_id: p.clientId,
      }).toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.warn(`[x-link] token exchange → ${res.status}`);
      return null;
    }
    const body = (await res.json()) as { access_token?: unknown };
    return typeof body.access_token === "string" && body.access_token ? body.access_token : null;
  } catch (e) {
    console.warn("[x-link] token exchange failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
