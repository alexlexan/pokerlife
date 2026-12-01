import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { playersQuery } from "@/lib/queries";
import { breadcrumbList, getPlayer, localName, revalidate, seedPlayer } from "@/lib/server-data";
import { bestResult, formatMoney } from "@/lib/derive";
import { SITE_NAME, SITE_URL, absoluteUrl, metaDescription, type Locale } from "@/lib/seo";
import type { PlayerDetail } from "@/types/api";
import { PlayerView } from "./player-view";

type Props = { params: Promise<{ locale: string; slug: string }> };

const absolute = (url: string) => new URL(url, SITE_URL).toString();

/** Total live + online earnings and the best cash, formatted; null when the player has no numbers. */
function earnings(player: PlayerDetail, locale: Locale): { total: string; best: string } | null {
  const total = (player.totalLive ?? 0) + (player.totalOnline ?? 0);
  const top = bestResult(player.results);
  const best =
    player.bestCash != null
      ? formatMoney(player.bestCash, "USD", locale)
      : top?.prize != null
        ? formatMoney(top.prize, top.currency ?? "USD", locale)
        : null;
  return total > 0 && best ? { total: formatMoney(total, "USD", locale), best } : null;
}

/** Profiles the player links to, as schema.org `sameAs` (same URLs the profile header shows). */
function sameAs(player: PlayerDetail): string[] {
  return [
    player.tgChannel && `https://t.me/${player.tgChannel}`,
    player.twitchChannel && `https://twitch.tv/${player.twitchChannel}`,
    player.youtubeChannel,
    player.hendonmobId && `https://pokerdb.thehendonmob.com/player.php?a=p&n=${player.hendonmobId}`,
  ].filter((u): u is string => !!u);
}

// No paths at build time: each one is rendered on first visit, then served from cache (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const player = await getPlayer(slug);
  // API down: minimal metadata (the page itself throws → error page); not the "not found" metadata.
  if (player === undefined) return { title: { absolute: SITE_NAME } };
  if (!player) return {};
  const t = await getTranslations({ locale, namespace: "seo.player" });
  const name = localName(player, locale);
  const money = earnings(player, locale);
  return pageMetadata({
    locale,
    path: `/players/${slug}`,
    title: t("title", { name }),
    description: money ? t("description", { name, ...money }) : t("descriptionShort", { name }),
    type: "profile",
    image: player.photoUrl ? { url: absolute(player.photoUrl), alt: name } : undefined,
  });
}

export default async function PlayerPage({ params }: Props) {
  const { locale: l, slug } = await params;
  setRequestLocale(l);
  const locale = l as Locale;
  const player = await getPlayer(slug);
  if (player === null) notFound();
  // API down or erroring: a 500 error page, never a 404 that search engines would drop the URL for.
  if (!player) throw new Error("API unavailable: /players/" + slug);

  const qc = makeQueryClient();
  seedPlayer(qc, slug, player);
  // The rank in the header comes from the full list. Stories stay client-side: they are grouped
  // by the viewer's time zone, which the server does not know.
  await qc.prefetchQuery(playersQuery(revalidate(300)));

  const nav = await getTranslations({ locale, namespace: "nav" });
  const url = absoluteUrl(`/players/${slug}`, locale);

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Person",
            name: localName(player, locale),
            ...(player.nameRu && player.nameRu !== player.nameEn
              ? { alternateName: locale === "ru" ? player.nameEn : player.nameRu }
              : {}),
            ...(player.photoUrl ? { image: absolute(player.photoUrl) } : {}),
            ...(player.country ? { nationality: { "@type": "Country", name: player.country } } : {}),
            ...((locale === "ru" && player.bioRu) || player.bio
              ? { description: metaDescription((locale === "ru" && player.bioRu) || player.bio, 300) }
              : {}),
            url,
            ...(sameAs(player).length ? { sameAs: sameAs(player) } : {}),
          },
          breadcrumbList([
            [nav("home"), absoluteUrl("/", locale)],
            [nav("players"), absoluteUrl("/players", locale)],
            [localName(player, locale), url],
          ]),
        ]}
      />
      <HydrationBoundary state={dehydrate(qc)}>
        <PlayerView slug={slug} />
      </HydrationBoundary>
    </>
  );
}
