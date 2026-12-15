import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StoriesSection } from "@/components/stories/stories-section";
import { HomeBento } from "@/components/home/home-bento";
// import { HomeSidebar } from "@/components/home/home-sidebar"; // TODO(ads): вернуть вместе с рекламой и партнёрами
import { PostsFeed } from "@/widgets/posts-feed";
import { postsQuery } from "@/entities/post";
import { monthPlayersQuery } from "@/entities/player";
import { PlayerPostsStrip } from "@/widgets/player-posts-strip";
import { MarketOfDay } from "@/components/home/market-of-day";
import { ErrorBoundary } from "@/components/error-boundary";
import { makeQueryClient } from "@/lib/query-client";
import { festivalsQuery, marketsQuery, storiesQuery, streamsQuery } from "@/lib/queries";
import { revalidate } from "@/lib/server-data";
import { TAG } from "@/lib/cache-tags";
import { homeFestival } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * «Ближайшее событие», picked on the server so the tile is in the first HTML (no layout jump on hydration).
 * Statuses come from the API (derived from the dates); the client only adds the "in N days" caption.
 * An API failure just leaves the tile out.
 * Its own query client: the festival lists (every event of every series, ~100 KB) must not go into the page's
 * dehydrated state — no client component on the home page reads them, the tile gets the one festival as a prop.
 */
async function loadNextFestival() {
  const qc = makeQueryClient();
  const of = (status: "ONGOING" | "UPCOMING") => qc.fetchQuery(festivalsQuery(status, revalidate(60, [TAG.festivals, TAG.home]))).catch(() => []);
  const [ongoing, upcoming] = await Promise.all([of("ONGOING"), of("UPCOMING")]);
  return homeFestival([...ongoing, ...upcoming], Date.now());
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "seo" });
  const english = locale === "en";
  const qc = makeQueryClient();
  // prefetch* never throw: a failed query is left out of the dehydrated state and the client retries it.
  const [nextFestival] = await Promise.all([
    loadNextFestival(),
    english ? null : qc.prefetchQuery(storiesQuery({}, revalidate(60, [TAG.stories, TAG.home]))),
    qc.prefetchQuery(streamsQuery(revalidate(60, [TAG.streams, TAG.home]))),
    qc.prefetchQuery(monthPlayersQuery(revalidate(300, [TAG.players, TAG.home]))),
    // «Прогноз дня» (same TTL as the predictions page); the client refetches on mount since pools move with every stake
    qc.prefetchQuery(marketsQuery("open", undefined, revalidate(30))),
    // The feed and the players' strip as they ask for them on first render (filters must match their query keys;
    // the key ignores the session).
    qc.prefetchInfiniteQuery(postsQuery({ category: undefined, favorites: false, from: "news" }, locale, undefined, revalidate(60, [TAG.posts, TAG.home]))),
    qc.prefetchInfiniteQuery(postsQuery({ from: "social", favorites: false }, locale, undefined, revalidate(60, [TAG.posts, TAG.home]))),
  ]);

  return (
    <HydrationBoundary state={dehydrate(qc)}>
      {/* EN: no Telegram stories (they are Russian) — the «Feed» strip takes their place at the top */}
      {english && (
        <ErrorBoundary>
          <PlayerPostsStrip />
        </ErrorBoundary>
      )}
      <div className={PAGE}>
        <h1 className="eyebrow mb-3 text-muted-foreground md:mb-4">{t("siteTitle")}</h1>
        {!english && (
          <ErrorBoundary>
            <StoriesSection />
          </ErrorBoundary>
        )}
        <ErrorBoundary>
          <HomeBento festival={nextFestival} />
        </ErrorBoundary>
        <ErrorBoundary>
          <MarketOfDay className="mt-3 md:mt-4" />
        </ErrorBoundary>
      </div>
      {/* edge to edge: the band spans the whole window, its content lines up with the page */}
      {!english && (
        <ErrorBoundary>
          <PlayerPostsStrip className="mt-8" />
        </ErrorBoundary>
      )}
      <div className={cn(PAGE, "pb-16")}>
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
    </HydrationBoundary>
  );
}
