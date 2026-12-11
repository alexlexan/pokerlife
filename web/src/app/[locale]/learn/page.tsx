// /learn — the hub: hero from ru|en/hub.ts and a GameTile per registered game (level, minutes, tone and cards come
// from each page via the registry, so the hub never drifts from the pages). Task 10 adds the frame's other sections.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GameTile } from "@/components/learn/game-tile";
import { PROSE } from "@/components/learn/blocks";
import { RichText } from "@/components/learn/rich-text";
import { GAME_SLUGS, loadHub, loadTiles } from "@/content/learn/registry";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const hub = await loadHub(locale);
  if (!hub) return {};
  return pageMetadata({ locale: locale as Locale, path: "/learn", title: hub.seo.title, description: hub.seo.description });
}

export default async function LearnHubPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const hub = await loadHub(locale);
  if (!hub) notFound();
  const [t, games] = await Promise.all([getTranslations({ locale, namespace: "learn" }), loadTiles(locale, GAME_SLUGS)]);

  return (
    <div className={cn(PAGE, "pb-20")}>
      <section className="pt-8 md:pt-12">
        <span className="eyebrow">{t("title")}</span>
        <h1 className="mt-3 text-[30px] leading-[1.08] md:mt-3.5 md:text-[52px] md:leading-[1.04]">{hub.title}</h1>
        <p className={cn("mt-4 max-w-[560px]", PROSE, "md:text-[17px]")}>
          <RichText text={hub.lead} />
        </p>
      </section>

      <section className="mt-10 md:mt-14">
        <h2 className="text-[21px] leading-[1.2] md:text-[26px]">{t("eyebrow")}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {games.map((g) => (
            <GameTile
              key={g.slug}
              href={`/learn/${g.slug}`}
              tone={g.tone}
              name={g.name}
              text={g.text}
              meta={`${t(`level.${g.level}`)} · ${t("minutes", { n: g.minutes })}`}
              cards={g.cards}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
