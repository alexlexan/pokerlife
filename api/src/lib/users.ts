import { prisma } from "./prisma";
import type { Role } from "../generated/prisma/client";

export interface ApiClaims {
  /** Google account id */
  sub: string;
  email: string | null;
  name: string | null;
  picture: string | null;
}

interface CachedUser {
  id: string;
  role: Role;
  bannedAt: Date | null;
  expires: number;
}

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, CachedUser>();

/** Finds or creates the User for a Google account; profile fields are refreshed at most once a minute. */
export async function resolveUser(claims: ApiClaims): Promise<Omit<CachedUser, "expires">> {
  const hit = cache.get(claims.sub);
  if (hit && hit.expires > Date.now()) return hit;

  const profile = {
    ...(claims.name ? { name: claims.name } : {}),
    ...(claims.picture ? { image: claims.picture } : {}),
  };
  const user = await prisma.user.upsert({
    where: { googleId: claims.sub },
    update: { ...profile, ...(claims.email ? { email: claims.email } : {}) },
    create: { googleId: claims.sub, email: claims.email ?? `${claims.sub}@users.google`, ...profile },
    select: { id: true, role: true, bannedAt: true },
  });
  const entry = { ...user, expires: Date.now() + CACHE_TTL_MS };
  cache.set(claims.sub, entry);
  return user;
}

/** Drops a cached user so a ban/role change applies on the next request. */
export function forgetUser(googleId: string) {
  cache.delete(googleId);
}
