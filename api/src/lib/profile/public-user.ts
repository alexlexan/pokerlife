// api/src/lib/profile/public-user.ts — how a user appears to others: nickname/avatar from /me, else Google's,
// plus the cosmetics they wear (shop part 1 equip slots).
import { publicName } from "../moderation";
import { itemById, type CosmeticSlot } from "../shop/catalog";

/** Prisma `select` for the columns publicUser() reads. */
export const USER_FACE = { nickname: true, name: true, avatarUrl: true, image: true, frameId: true, nickStyleId: true, badgeId: true } as const;

export type UserFace = {
  nickname: string | null; name: string | null; avatarUrl: string | null; image: string | null;
  frameId: string | null; nickStyleId: string | null; badgeId: string | null;
};
export type UserLook = { frame: string | null; nick: string | null; badge: string | null };

const ofSlot = (id: string | null, slot: CosmeticSlot) => (id && itemById(id)?.slot === slot ? id : null);

/** The cosmetics a user wears, as catalog ids; an id that is not a catalog item of that slot → null. */
export const userLook = (u: Pick<UserFace, "frameId" | "nickStyleId" | "badgeId">): UserLook =>
  ({ frame: ofSlot(u.frameId, "FRAME"), nick: ofSlot(u.nickStyleId, "NICK"), badge: ofSlot(u.badgeId, "BADGE") });

export function publicUser(u: UserFace): { name: string | null; image: string | null; look: UserLook } {
  return { name: u.nickname ?? publicName(u.name), image: u.avatarUrl ?? u.image, look: userLook(u) };
}
