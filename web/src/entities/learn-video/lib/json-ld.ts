import { absoluteUrl, metaDescription, type Locale } from "@/lib/seo";
import type { LearnVideoDetail } from "@/types/api";

const isoDuration = (sec: number) => {
  const [h, m, s] = [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60];
  return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}${s || sec < 60 ? `${s}S` : ""}`;
};

/** schema.org VideoObject; the chapters are Clips («key moments» in Google). */
export const learnVideoLd = (v: LearnVideoDetail, locale: Locale) => {
  const url = absoluteUrl(`/learn/videos/${v.slug}`, locale);
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: metaDescription(v.description, 300),
    thumbnailUrl: [v.posterUrl],
    uploadDate: v.publishedAt,
    duration: isoDuration(v.durationSec),
    contentUrl: v.url1080 ?? v.url720,
    inLanguage: v.lang,
    ...(v.authorName ? { author: { "@type": "Person", name: v.authorName, sameAs: v.authorLinks } } : {}),
    url,
    ...(v.chapters.length
      ? {
          hasPart: v.chapters.map((c, i) => ({
            "@type": "Clip", name: c.title, startOffset: c.t, endOffset: v.chapters[i + 1]?.t ?? v.durationSec, url: `${url}?t=${c.t}`,
          })),
        }
      : {}),
  };
};
