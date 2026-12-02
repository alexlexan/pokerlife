import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StatTile } from "@/components/ui/stat-tile";
import { Tile } from "@/components/ui/tile";
import { apiFetchWithError } from "@/lib/api";
import { formatStat, telegramContact } from "@/lib/feedback";
import { pageMetadata } from "@/lib/page-metadata";
import { revalidate } from "@/lib/server-data";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/seo";
import type { SiteStats } from "@/types/api";
import { PartnerForm } from "./partner-form";

type Props = { params: Promise<{ locale: string }> };

const FORMATS = ["series", "special", "streams", "channel"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "seo.partners" });
  return pageMetadata({ locale, path: "/partners", title: t("title"), description: t("description") });
}

/** Real numbers for the tiles (GET /stats/site, 10 min); null when the API is down — the tiles are then left out. */
async function siteStats(): Promise<SiteStats | null> {
  try {
    return await apiFetchWithError<SiteStats>("/stats/site", undefined, revalidate(600));
  } catch {
    return null;
  }
}

export default async function PartnersPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "partners" });
  const stats = await siteStats();
  // build-time values (NEXT_PUBLIC_*): the «Напрямую» block shows only what is configured
  const email = process.env.NEXT_PUBLIC_PARTNERS_EMAIL?.trim() || null;
  const telegram = telegramContact(process.env.NEXT_PUBLIC_PARTNERS_TELEGRAM);
  const direct = email || telegram;

  return (
    <div className={PAGE}>
      <section className="grid gap-8 pt-8 pb-8 md:pt-16 md:pb-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-14">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand">{t("eyebrow")}</p>
          <h1 className="mt-3.5 mb-4 text-[30px] leading-[1.1] md:text-[42px]">{t("title")}</h1>
          <p className="max-w-[560px] text-base leading-relaxed text-ink/80 md:text-[17px]">{t("lead")}</p>
        </div>
        {stats && (
          <div className="grid grid-cols-2 gap-3">
            <StatTile tone="accent" label={t("stats.players")} value={formatStat(stats.players, locale)} sub={t("stats.playersSub")} />
            <StatTile label={t("stats.posts")} value={formatStat(stats.postsLast30Days, locale)} sub={t("stats.postsSub")} />
            <StatTile label={t("stats.festivals")} value={formatStat(stats.festivals, locale)} sub={t("stats.festivalsSub")} />
            <StatTile label={t("stats.channels")} value={formatStat(stats.tgChannels, locale)} sub={t("stats.channelsSub")} />
          </div>
        )}
      </section>

      <section className="py-6 md:pb-12">
        <h2 className="mb-4 text-xl md:text-[22px]">{t("formatsTitle")}</h2>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {FORMATS.map((f) => (
            <div key={f} className="rounded-tile border border-line bg-surface p-[22px]">
              <b className="mb-2 block text-base font-semibold">{t(`formats.${f}.title`)}</b>
              <p className="text-sm leading-relaxed text-muted-foreground">{t(`formats.${f}.text`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={cn("grid gap-6 pt-2 md:gap-10", direct && "lg:grid-cols-[1fr_380px]")}>
        <Tile className={cn("p-5 md:p-8", !direct && "lg:max-w-[760px]")}>
          <PartnerForm />
        </Tile>
        {direct && (
          <aside>
            <div className="rounded-tile border border-line bg-surface p-6">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">{t("direct")}</span>
              {email && (
                <a href={`mailto:${email}`} className="mt-2.5 mb-1 block break-all text-lg font-bold hover:text-brand">
                  {email}
                </a>
              )}
              {telegram && (
                <a href={telegram.href} target="_blank" rel="noopener noreferrer" className={cn("block text-sm text-muted-foreground hover:text-brand", !email && "mt-2.5")}>
                  Telegram: {telegram.label}
                </a>
              )}
            </div>
          </aside>
        )}
      </section>
    </div>
  );
}
