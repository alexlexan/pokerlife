// /learn/videos — our teaching videos in the page's language, with a client-side filter by kind.
import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { JsonLd } from "@/components/seo/json-ld";
import { VideoCard, fetchLearnVideos, kindsOf } from "@/entities/learn-video";
import { Link, redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { learnBreadcrumb, learnItemList } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import { alternates, type Locale } from "@/lib/seo";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { KindFilter } from "./kind-filter";

type Props = { params: Promise<{ locale: string }> };
const PATH = "/learn/videos";
const TTL = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  // per request: an image is built before the API of the same release is up; the API answers are data-cached
  await connection();
  const t = await getTranslations({ locale, namespace: "learnVideos" });
  const lists = await Promise.all(routing.locales.map((l) => fetchLearnVideos(l, { limit: 1, ttl: TTL }).catch(() => [])));
  const available = routing.locales.filter((_, i) => lists[i].length > 0);
  return {
    ...pageMetadata({ locale, path: PATH, title: t("seoTitle"), description: t("seoDescription") }),
    // a language without videos redirects, so it is not an alternate
    alternates: alternates(PATH, locale, available.length ? available : [locale]),
  };
}

export default async function LearnVideosPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  await connection();
  const videos = await fetchLearnVideos(locale, { ttl: TTL });
  if (videos.length === 0) redirect({ href: "/learn", locale });
  const [t, tl, tNav] = await Promise.all([
    getTranslations({ locale, namespace: "learnVideos" }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  return (
    <div className={cn(PAGE, "pb-20")}>
      <JsonLd
        data={[
          learnBreadcrumb(locale, tNav("home"), [[tl("title"), "/learn"], [t("title"), PATH]]),
          learnItemList(locale, t("h1"), videos.map((v) => ({ name: v.title, path: `${PATH}/${v.slug}` }))),
        ]}
      />
      <nav aria-label={tl("breadcrumb")} className="pt-4 text-xs text-muted-foreground md:pt-7 md:text-13">
        <Link href="/learn" className="hover:text-ink">{tl("title")}</Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <span className="text-ink">{t("title")}</span>
      </nav>
      <h1 className="mt-5 text-[30px] leading-[1.08] md:mt-6 md:text-[52px] md:leading-[1.04]">{t("h1")}</h1>
      <p className="mt-4 max-w-[640px] text-[15px] leading-[1.6] text-muted-foreground md:text-[17px]">{t("lead")}</p>
      <Suspense fallback={<div className="mt-6 h-9" />}>
        <KindFilter kinds={kindsOf(videos)} total={videos.length} />
      </Suspense>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => (
          <div key={v.slug} data-kind={v.kind}>
            <VideoCard video={v} />
          </div>
        ))}
      </div>
    </div>
  );
}
