import type { FollowItem } from "@/types/api";
import type { SubscriptionTarget } from "../model/use-subscriptions";

/** POST /subscriptions body of a «Подписки» card. */
export const followTarget = ({ kind, targetId }: Pick<FollowItem, "kind" | "targetId">): SubscriptionTarget =>
  kind === "PLAYER" ? { playerId: targetId } : kind === "MEDIA" ? { mediaSourceId: targetId } : { streamId: targetId };
