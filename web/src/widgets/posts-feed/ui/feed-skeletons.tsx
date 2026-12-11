import { Tile } from "@/components/ui/tile";
import { cn } from "@/lib/utils";

type FeedSkeletonProps = {
  count?: number;
  className?: string;
};

/** Placeholder grid cards. */
export const FeedSkeleton = ({ count = 6, className }: FeedSkeletonProps) => (
  <div className={cn("mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
    {Array.from({ length: count }).map((_, i) => (
      <Tile key={i}>
        <div className="aspect-[16/10] animate-pulse bg-surface-2" />
        <div className="space-y-2.5 p-5">
          <div className="h-3 w-32 animate-pulse rounded bg-surface-2" />
          <div className="h-5 w-4/5 animate-pulse rounded bg-surface-2" />
          <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
        </div>
      </Tile>
    ))}
  </div>
);

type CarouselSkeletonProps = {
  className?: string;
};

/** The carousel's shape (PostsCarousel): a centred tall card with dimmed neighbours, then the arrows/dots row. */
export const CarouselSkeleton = ({ className }: CarouselSkeletonProps) => (
  <div className={className} aria-hidden>
    <div className="-mx-4 flex justify-center overflow-hidden md:mx-0">
      {[false, true, false].map((active, i) => (
        <div key={i} className="h-[520px] min-w-0 flex-[0_0_85%] px-1.5 md:h-[640px] md:flex-[0_0_540px] md:px-2.5">
          <div className={cn("flex h-full flex-col gap-4 rounded-tile border border-ink/9 bg-surface p-5", !active && "scale-95 opacity-45")}>
            <div className="flex items-center gap-2.5">
              <div className="size-9 animate-pulse rounded-full bg-surface-2" />
              <div className="h-3 w-32 animate-pulse rounded bg-surface-2" />
            </div>
            <div className="h-6 w-4/5 animate-pulse rounded bg-surface-2" />
            <div className="flex-1 animate-pulse rounded-xl bg-surface-2" />
            <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
          </div>
        </div>
      ))}
    </div>
    <div className="mt-5 h-2 md:h-[42px]" />
  </div>
);

type FeedLoadingProps = {
  view: "grid" | "carousel" | null;
};

/**
 * Skeleton of the chosen view. Before hydration the view is unknown (null): both render and
 * <html data-feed-view> (set in <head> from the stored view) shows the chosen one.
 */
export const FeedLoading = ({ view }: FeedLoadingProps) => {
  if (view === "grid") return <FeedSkeleton />;
  if (view === "carousel") return <CarouselSkeleton />;
  return (
    <>
      <FeedSkeleton className="hidden [html[data-feed-view=grid]_&]:grid" />
      <CarouselSkeleton className="[html[data-feed-view=grid]_&]:hidden" />
    </>
  );
};
