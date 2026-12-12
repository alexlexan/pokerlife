// web/src/entities/follow/ui/follow-card-skeleton.tsx
import { cn } from "@/lib/utils";

type FollowCardSkeletonProps = { className?: string };

/** A grey FollowCard while the tab loads. */
export const FollowCardSkeleton = ({ className }: FollowCardSkeletonProps) => (
  <div className={cn("flex flex-col items-center rounded-tile border border-ink/9 bg-surface px-3 pb-4 pt-5", className)} aria-hidden>
    <span className="size-[72px] animate-pulse rounded-full bg-surface-2" />
    <span className="mt-3.5 h-2.5 w-16 animate-pulse rounded bg-surface-2" />
    <span className="mt-2 h-4 w-24 animate-pulse rounded bg-surface-2" />
    <span className="mt-2 h-3 w-28 animate-pulse rounded bg-surface-2" />
    <span className="mt-4 h-[34px] w-full animate-pulse rounded-full bg-surface-2" />
  </div>
);
