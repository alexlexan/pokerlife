import { StoriesSection } from "@/components/stories/stories-section";
import { HomeBento } from "@/components/home/home-bento";
// import { HomeSidebar } from "@/components/home/home-sidebar"; // TODO(ads): вернуть вместе с рекламой и партнёрами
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
      <div id="feed" className="mt-8">
        <ErrorBoundary>
          <PostsFeed />
        </ErrorBoundary>
      </div>
      {/* TODO(ads): правая колонка вернётся, когда появятся реклама и партнёры —
          тогда в ней будут рекламные/партнёрские плитки + подписки и календарь,
          а лента снова займёт 8 колонок (lg:grid-cols-12, feed lg:col-span-8, 2 колонки карточек).
          Пока скрыта: лента на всю ширину в 3 колонки.
      <aside className="hidden flex-col gap-4 lg:sticky lg:top-24 lg:col-span-4 lg:flex lg:pt-[58px]">
        <ErrorBoundary>
          <HomeSidebar />
        </ErrorBoundary>
      </aside>
      */}
    </div>
  );
}
