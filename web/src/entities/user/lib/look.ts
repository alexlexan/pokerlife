// web/src/entities/user/lib/look.ts — a user's equipped cosmetics (catalog ids, see lib/looks.ts for how they look).
import type { UserLook } from "@/types/api";

export const NO_LOOK: UserLook = { frame: null, nick: null, badge: null };

/** The look of anything carrying one (comment user, leader, profile…); NO_LOOK when there is none. */
export const lookOf = (x?: { look?: UserLook | null } | null): UserLook => x?.look ?? NO_LOOK;
