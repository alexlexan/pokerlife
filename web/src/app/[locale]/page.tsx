import { StoriesSection } from "@/components/stories/stories-section";
import { HomeBento } from "@/components/home/home-bento";
import { HomeSidebar } from "@/components/home/home-sidebar";
import { PostsFeed } from "@/components/feed/posts-feed";
import { ErrorBoundary } from "@/components/error-boundary";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <div className={cn(PAGE, "pb-16")}>
      <ErrorBoundary>
        <StoriesSection />
      </ErrorBoundary>
      <ErrorBoundary>
        <HomeBento />
      </ErrorBoundary>
      <div className="mt-8 grid gap-4 lg:grid-cols-12 lg:items-start">
        <div id="feed" className="lg:col-span-8">
          <ErrorBoundary>
            <PostsFeed />
          </ErrorBoundary>
        </div>
        <aside className="hidden flex-col gap-4 lg:sticky lg:top-24 lg:col-span-4 lg:flex lg:pt-[58px]">
          <ErrorBoundary>
            <HomeSidebar />
          </ErrorBoundary>
        </aside>
      </div>
    </div>
  );
}
