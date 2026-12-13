import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { StreamDetail } from "@/types/api";
import { JsonLd } from "@/components/seo/json-ld";
import { PLATFORM_NAME, localName } from "@/lib/derive";
import { pageMetadata } from "@/lib/page-metadata";
import { SITE_URL, absoluteUrl, metaDescription, type Locale } from "@/lib/seo";
import { breadcrumbList, fetchDetail } from "@/lib/server-data";
import { QuestTrack, streamTargets } from "@/features/quest-marks";
import { PAGE } from "@/lib/ui";
import { StreamView } from "./stream-view";

interface Params {
  params: Promise<{ locale: string; slug: string }>;
}

/** Shared by generateMetadata and the page (one request); null = 404, API down throws. Live state: fresh within 30 s. */
const getStream = (slug: string) => fetchDetail<StreamDetail>("/streams", slug, 30);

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
  if (!s) notFound();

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
      <div className={PAGE}>
        <QuestTrack targets={streamTargets(s.id, s.isLive, s.startedAt)} className="-mt-10 mb-10" />
      </div>
    </>
  );
}
