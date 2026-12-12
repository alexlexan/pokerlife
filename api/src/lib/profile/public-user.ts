// api/src/lib/profile/public-user.ts — how a user appears to others: nickname/avatar from /me, else Google's.
import { publicName } from "../moderation";

/** Prisma `select` for the columns publicUser() reads. */
export const USER_FACE = { nickname: true, name: true, avatarUrl: true, image: true } as const;

export type UserFace = { nickname: string | null; name: string | null; avatarUrl: string | null; image: string | null };

export function publicUser(u: UserFace): { name: string | null; image: string | null } {
  return { name: u.nickname ?? publicName(u.name), image: u.avatarUrl ?? u.image };
}
