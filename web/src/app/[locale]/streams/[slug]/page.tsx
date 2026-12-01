import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { StreamDetail } from "@/types/api";
import { JsonLd } from "@/components/seo/json-ld";
import { ApiError, apiFetchWithError } from "@/lib/api";
import { PLATFORM_NAME, localName } from "@/lib/derive";
import { pageMetadata } from "@/lib/page-metadata";
import { SITE_URL, absoluteUrl, metaDescription, type Locale } from "@/lib/seo";
import { breadcrumbList, revalidate } from "@/lib/server-data";
import { StreamView } from "./stream-view";

interface Params {
  params: Promise<{ locale: string; slug: string }>;
}

/** One request per render (metadata + page). null = 404, undefined = API down. Live state: fresh within 30 s. */
const getStream = cache(async (slug: string): Promise<StreamDetail | null | undefined> => {
  try {
    return await apiFetchWithError<StreamDetail>(`/streams/${encodeURIComponent(slug)}`, undefined, revalidate(30));
  } catch (e) {
    return e instanceof ApiError && e.status === 404 ? null : undefined;
  }
});

function describe(s: StreamDetail, locale: Locale) {
  const name = s.title ?? s.channelName;
  const about = s.festival ? localName(s.festival, locale) : s.player ? localName(s.player, locale) : null;
  const details = [s.channelName, about, PLATFORM_NAME[s.platform], s.lang?.toUpperCase()].filter(Boolean).join(", ");
  return { name, details };
}

// No paths at build time: each one is rendered on first visit, then served from cache (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const s = await getStream(slug);
  if (s === undefined) return { title: { absolute: "PokerLife" } };
  if (!s) return {};
  const t = await getTranslations({ locale, namespace: "seo.stream" });
  const d = describe(s, locale);
  const image = s.thumbnailUrl ?? s.festival?.coverUrl ?? s.avatarUrl ?? s.player?.photoUrl;
  return pageMetadata({
    locale,
    path: `/streams/${s.slug}`,
    title: t(s.isLive ? "titleLive" : "title", { name: d.name }),
    description: metaDescription(t("description", { name: d.name, details: d.details })),
    image: image ? { url: image, alt: d.name } : undefined,
  });
}

/** The player URL for schema.org `embedUrl` (Twitch needs a parent: the canonical host). */
function embedUrl(s: StreamDetail): string | null {
  if (s.platform === "YOUTUBE") return s.videoId ? `https://www.youtube.com/embed/${s.videoId}` : null;
  return `https://player.twitch.tv/?channel=${s.channelId}&parent=${new URL(SITE_URL).hostname}`;
}

export default async function StreamPage({ params }: Params) {
  const { locale: l, slug } = await params;
  setRequestLocale(l);
  const locale = l as Locale;
  const s = await getStream(slug);
  if (s === null) notFound();
  // API down or erroring: a 500 error page, never a 404 that search engines would drop the URL for.
  if (!s) throw new Error("API unavailable: /streams/" + slug);

  const tNav = await getTranslations({ locale, namespace: "nav" });
  const tSeo = await getTranslations({ locale, namespace: "seo.stream" });
  const d = describe(s, locale);
  const url = absoluteUrl(`/streams/${s.slug}`, locale);
  const thumbnail = s.thumbnailUrl ?? s.avatarUrl;
  const embed = embedUrl(s);

  return (
    <>
      <JsonLd
        data={[
          // A live broadcast: VideoObject published by a live BroadcastEvent (Google's live badge markup).
          ...(s.isLive && s.startedAt && thumbnail
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "VideoObject",
                  name: d.name,
                  description: metaDescription(tSeo("description", { name: d.name, details: d.details })),
                  thumbnailUrl: [thumbnail],
                  uploadDate: s.startedAt,
                  ...(embed ? { embedUrl: embed } : {}),
                  url,
                  publication: {
                    "@type": "BroadcastEvent",
                    isLiveBroadcast: true,
                    startDate: s.startedAt,
                  },
                },
              ]
            : []),
          breadcrumbList([
            [tNav("home"), absoluteUrl("/", locale)],
            [tNav("streams"), absoluteUrl("/streams", locale)],
            [d.name, url],
          ]),
        ]}
      />
      <StreamView stream={s} />
    </>
  );
}
