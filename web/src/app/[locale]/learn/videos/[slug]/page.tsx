// /learn/videos/<slug> — one teaching video. A video that exists only in the other language sends to this language's list,
// so the header's language switch never lands on a 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { VideoAuthor, VideoCard, VideoPlayer, fetchLearnVideo, learnVideoLd } from "@/entities/learn-video";
import { Link, redirect } from "@/i18n/navigation";
import { localName } from "@/lib/derive";
import { formatDate } from "@/lib/format";
import { learnBreadcrumb } from "@/lib/learn/json-ld";
import { learnLinks } from "@/lib/learn/link-title";
import { pageMetadata } from "@/lib/page-metadata";
import { alternates, metaDescription, type Locale } from "@/lib/seo";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; slug: string }> };
const PILL = cn("inline-flex h-9 items-center rounded-full bg-surface-2 px-4 text-sm font-semibold hover:text-brand-text", FOCUS_RING);

// No paths at build time: each page is rendered on the first visit, then cached until the API expires its tags.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const found = await fetchLearnVideo(slug, locale);
  if (!found || !("video" in found)) return {};
  const { video } = found;
  const path = `/learn/videos/${video.slug}`;
  return {
    ...pageMetadata({ locale, path, title: video.title, description: metaDescription(video.description), image: { url: video.posterUrl, alt: video.title } }),
    alternates: alternates(path, locale, video.langs),
  };
}

export default async function LearnVideoPage({ params }: Props) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const found = await fetchLearnVideo(slug, locale);
  if (!found) notFound();
  if (!("video" in found)) return redirect({ href: "/learn/videos", locale });
  const { video } = found;
  const [t, tl, tNav, format] = await Promise.all([
    getTranslations({ locale, namespace: "learnVideos" }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
    getFormatter({ locale }),
  ]);
  const links = await learnLinks(locale, video.links, (tool) => tl(`tools.hub.${tool}.name`));
  const groups = [
    { title: t("players"), items: video.players.map((p) => ({ href: `/players/${p.slug}`, title: localName(p, locale) })) },
    { title: t("festival"), items: video.festival ? [{ href: `/events/${video.festival.slug}`, title: localName(video.festival, locale) }] : [] },
    { title: t("links"), items: links },
  ].filter((g) => g.items.length > 0);

  return (
    <div className={cn(PAGE, "pb-20")}>
      <JsonLd
        data={[
          learnVideoLd(video, locale),
          learnBreadcrumb(locale, tNav("home"), [[tl("title"), "/learn"], [t("title"), "/learn/videos"], [video.title, `/learn/videos/${video.slug}`]]),
        ]}
      />
      <nav aria-label={tl("breadcrumb")} className="pt-4 text-xs text-muted-foreground md:pt-7 md:text-13">
        <Link href="/learn" className="hover:text-ink">{tl("title")}</Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <Link href="/learn/videos" className="hover:text-ink">{t("title")}</Link>
      </nav>
      <article className="mx-auto mt-5 max-w-[960px]">
        <VideoPlayer key={video.slug} video={video}>
          <h1 className="mt-5 text-[26px] leading-[1.12] md:text-[38px]">{video.title}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {t(`kind.${video.kind}`)} · {formatDate(format, video.publishedAt)}
          </p>
          <VideoAuthor video={video} />
        </VideoPlayer>
        <p className="mt-6 text-[15px] leading-[1.65] whitespace-pre-line md:text-base">{video.description}</p>
        {groups.map((g) => (
          <section key={g.title} className="mt-8">
            <h2 className="text-xl md:text-[22px]">{g.title}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {g.items.map((i) => (
                <Link key={i.href} href={i.href} className={PILL}>{i.title}</Link>
              ))}
            </div>
          </section>
        ))}
      </article>
      {video.related.length > 0 && (
        <section className="mt-12 md:mt-16">
          <h2 className="text-[21px] leading-[1.2] md:text-[28px]">{t("related")}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {video.related.map((v) => (
              <VideoCard key={v.slug} video={v} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
