import { prisma } from "./prisma";
import type { Role } from "../generated/prisma/client";

export type AuthProvider = "google" | "telegram";

export interface ApiClaims {
  /** The provider's account id: Google account id, or Telegram user id (decimal string). */
  sub: string;
  /** Which sign-in the token comes from; old tokens without the claim are Google. */
  provider: AuthProvider;
  email: string | null;
  name: string | null;
  picture: string | null;
  /** Telegram @username (without @), Telegram tokens only. */
  username: string | null;
}

interface CachedUser {
  id: string;
  role: Role;
  bannedAt: Date | null;
  expires: number;
}

const CACHE_TTL_MS = 60_000;
/** Keyed by `${provider}:${sub}`. */
const cache = new Map<string, CachedUser>();
const SELECT = { id: true, role: true, bannedAt: true } as const;

/** Finds or creates the User for a Google or Telegram account; profile fields are refreshed at most once a minute. */
export async function resolveUser(claims: ApiClaims): Promise<Omit<CachedUser, "expires">> {
  const key = `${claims.provider}:${claims.sub}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit;

  const profile = {
    ...(claims.name ? { name: claims.name } : {}),
    ...(claims.picture ? { image: claims.picture } : {}),
  };
  const user =
    claims.provider === "telegram"
      ? await prisma.user.upsert({
          where: { telegramId: claims.sub },
          update: { ...profile, telegramUsername: claims.username },
          create: { telegramId: claims.sub, telegramUsername: claims.username, ...profile },
          select: SELECT,
        })
      : await prisma.user.upsert({
          where: { googleId: claims.sub },
          update: { ...profile, ...(claims.email ? { email: claims.email } : {}) },
          create: { googleId: claims.sub, email: claims.email ?? `${claims.sub}@users.google`, ...profile },
          select: SELECT,
        });
  const entry = { ...user, expires: Date.now() + CACHE_TTL_MS };
  cache.set(key, entry);
  return user;
}

/** Drops every cached entry of a user (internal User.id) so a ban/role/account change applies on the next request. */
export function forgetUser(userId: string) {
  for (const [key, entry] of cache) if (entry.id === userId) cache.delete(key);
}

/** For tests: forget everyone. */
export function resetUserCache() {
  cache.clear();
}
