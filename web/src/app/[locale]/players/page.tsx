import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { streamsQuery } from "@/lib/queries";
import { playersCountQuery, playersQuery, rankByEarnings } from "@/entities/player";
import { breadcrumbList, localName, revalidate } from "@/lib/server-data";
import { TAG } from "@/lib/cache-tags";
import { absoluteUrl, type Locale } from "@/lib/seo";
import type { Player } from "@/types/api";
import { PlayersList } from "@/widgets/players-list";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "seo.players" });
  return pageMetadata({ locale, path: "/players", title: t("title"), description: t("description") });
}

export default async function PlayersPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "nav" });
  const qc = makeQueryClient();
  // prefetchQuery never throws: a failed query is left out and the client retries it.
  await Promise.all([qc.prefetchQuery(playersQuery(revalidate(300, [TAG.players]))), qc.prefetchQuery(playersCountQuery("", revalidate(300, [TAG.players]))), qc.prefetchQuery(streamsQuery(revalidate(60, [TAG.streams])))]);
  const players = rankByEarnings(qc.getQueryData<Player[]>(playersQuery().queryKey) ?? []);

  return (
    <>
      <JsonLd
        data={[
          ...(players.length
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "ItemList",
                  itemListOrder: "https://schema.org/ItemListOrderDescending",
                  numberOfItems: players.length,
                  itemListElement: players.map((p, i) => ({
                    "@type": "ListItem",
                    position: i + 1,
                    url: absoluteUrl(`/players/${p.slug}`, locale),
                    name: localName(p, locale),
                  })),
                },
              ]
            : []),
          breadcrumbList([
            [t("home"), absoluteUrl("/", locale)],
            [t("players"), absoluteUrl("/players", locale)],
          ]),
        ]}
      />
      <HydrationBoundary state={dehydrate(qc)}>
        <PlayersList />
      </HydrationBoundary>
    </>
  );
}
