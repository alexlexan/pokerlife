import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { connection } from "next/server";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHeading } from "@/components/ui/page-heading";
import { playerDirectory, playerHref } from "@/entities/player";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/page-metadata";
import { absoluteUrl, type Locale } from "@/lib/seo";
import { breadcrumbList, getAllPlayers } from "@/lib/server-data";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "seo.playersAll" });
  return pageMetadata({ locale, path: "/players/all", title: t("title"), description: t("description") });
}

/**
 * Every player as a plain link, A–Z. /players loads its grid while scrolling, so its HTML links only the first page of
 * players: this is where crawlers find the rest.
 */
export default async function AllPlayersPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  // never at build, when the API may be unreachable; its answers are data-cached for an hour
  await connection();
  const [t, nav, players] = await Promise.all([
    getTranslations({ locale, namespace: "players" }),
    getTranslations({ locale, namespace: "nav" }),
    getAllPlayers(),
  ]);

  return (
    <div className={cn(PAGE, "pb-16")}>
      <JsonLd
        data={breadcrumbList([
          [nav("home"), absoluteUrl("/", locale)],
          [nav("players"), absoluteUrl("/players", locale)],
          [t("allTitle"), absoluteUrl("/players/all", locale)],
        ])}
      />
      <PageHeading
        eyebrow={
          <Link href="/players" className={cn("rounded-sm hover:text-brand", FOCUS_RING)}>
            {t("back")}
          </Link>
        }
        title={t("allTitle")}
      />
      {playerDirectory(players, locale).map((g) => (
        <section key={g.letter} className="mt-8 border-t border-line pt-5">
          <h2 className="font-display text-2xl">{g.letter}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-3 lg:grid-cols-4">
            {g.players.map((p) => (
              <li key={p.slug}>
                {/* hundreds of links on one page: no prefetch */}
                <Link href={playerHref(p.slug)} prefetch={false} className={cn("rounded-sm transition-colors hover:text-brand", FOCUS_RING)}>
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
