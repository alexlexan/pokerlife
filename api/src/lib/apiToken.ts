import jwt from "jsonwebtoken";
import type { ApiClaims } from "./users";

/** Must match web/src/lib/auth.ts (signApiToken). */
export const API_TOKEN_ISSUER = "pokerlife-web";
export const API_TOKEN_AUDIENCE = "pokerlife-api";

let warned = false;

/** For tests. */
export function resetApiJwtWarning() {
  warned = false;
}

/**
 * Secret of the web → API bearer token. `API_JWT_SECRET` keeps it separate from NextAuth's own session
 * encryption key; until it is set we fall back to `NEXTAUTH_SECRET` (with one warning) so nothing breaks.
 */
export function apiJwtSecret(): string {
  const own = process.env.API_JWT_SECRET;
  if (own) return own;
  if (!warned) {
    warned = true;
    console.warn("[auth] API_JWT_SECRET is not set — falling back to NEXTAUTH_SECRET (set API_JWT_SECRET in api and web)");
  }
  return process.env.NEXTAUTH_SECRET ?? "";
}

/** HS256 wants a key at least as long as its 256-bit output; anything shorter is brute-forceable. */
export const MIN_API_JWT_SECRET_BYTES = 32;

/**
 * Startup check: warns (never printing the secret) when the effective API token secret is shorter than
 * 32 bytes. Returns true when it warned.
 */
export function warnIfWeakApiJwtSecret(): boolean {
  const secret = apiJwtSecret();
  const bytes = Buffer.byteLength(secret, "utf8");
  if (!secret || bytes >= MIN_API_JWT_SECRET_BYTES) return false;
  const name = process.env.API_JWT_SECRET ? "API_JWT_SECRET" : "NEXTAUTH_SECRET";
  console.warn(
    `[auth] ${name} is ${bytes} bytes — use at least ${MIN_API_JWT_SECRET_BYTES} random bytes (e.g. \`openssl rand -base64 48\`)`,
  );
  return true;
}

/** Verifies the HS256 token signed by the web app: secret, algorithm, expiry, issuer and audience. */
export function verifyApiToken(token: string): ApiClaims | "invalid" {
  const secret = apiJwtSecret();
  if (!secret) return "invalid";
  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: API_TOKEN_ISSUER,
      audience: API_TOKEN_AUDIENCE,
    }) as jwt.JwtPayload & {
      email?: string | null; name?: string | null; picture?: string | null; id?: string; provider?: string; username?: string | null;
    };
    const sub = payload.sub ?? payload.id;
    if (!sub) return "invalid";
    // tokens signed before the Telegram sign-in have no provider: they are Google; an unknown provider is refused
    const provider = payload.provider ?? "google";
    if (provider !== "google" && provider !== "telegram") return "invalid";
    return {
      sub,
      provider,
      email: payload.email ?? null,
      name: payload.name ?? null,
      picture: payload.picture ?? null,
      username: typeof payload.username === "string" && payload.username ? payload.username : null,
    };
  } catch {
    return "invalid";
  }
}
