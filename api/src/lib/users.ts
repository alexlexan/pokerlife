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
/** Longest stored profile name. */
export const MAX_NAME = 128;

/** Finds or creates the User for a Google or Telegram account; profile fields are refreshed at most once a minute. */
export async function resolveUser(claims: ApiClaims): Promise<Omit<CachedUser, "expires">> {
  const key = `${claims.provider}:${claims.sub}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit;

  const name = claims.name?.trim().slice(0, MAX_NAME) || null;
  const profile = {
    ...(name ? { name } : {}),
    ...(claims.picture ? { image: claims.picture } : {}),
  };
  let user: Omit<CachedUser, "expires">;
  if (claims.provider === "telegram") {
    const row = await prisma.user.upsert({
      where: { telegramId: claims.sub },
      update: { telegramUsername: claims.username },
      create: { telegramId: claims.sub, telegramUsername: claims.username, ...profile },
      select: { ...SELECT, googleId: true, name: true, image: true },
    });
    // the Telegram name/photo are the profile only of a Telegram-only user; a linked Google user keeps Google's
    const stale = !row.googleId && ((name && name !== row.name) || (claims.picture && claims.picture !== row.image));
    if (stale) await prisma.user.update({ where: { id: row.id }, data: profile, select: { id: true } });
    user = { id: row.id, role: row.role, bannedAt: row.bannedAt };
  } else {
    user = await prisma.user.upsert({
      where: { googleId: claims.sub },
      update: { ...profile, ...(claims.email ? { email: claims.email } : {}) },
      create: { googleId: claims.sub, email: claims.email ?? `${claims.sub}@users.google`, ...profile },
      select: SELECT,
    });
  }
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
