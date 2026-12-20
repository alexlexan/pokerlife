import type { Metadata } from "next";
import { routing } from "@/i18n/routing";
import { OG_LOCALE, SITE_NAME, absoluteUrl, alternates, type Locale } from "@/lib/seo";

/**
 * Metadata for a page under the locale layout. Next merges `openGraph`/`twitter` shallowly
 * (a page's object replaces the layout's), so the shared fields are repeated here.
 * `image` overrides the default social card (`/og/<locale>.png`); `"file"` leaves `openGraph.images`/`twitter.images` unset so
 * the route's own `opengraph-image` file is used (in Next 16 a file image does not override images set here).
 * `article` pages may pass `modifiedTime` (ISO).
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
  type = "website",
  modifiedTime,
  image,
}: {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  type?: "website" | "profile" | "article";
  modifiedTime?: string;
  image?: { url: string; alt?: string } | "file";
}): Metadata {
  const images =
    image === "file"
      ? undefined
      : image
        ? [{ url: image.url, alt: image.alt ?? title }]
        : [{ url: `/og/${locale}.png`, width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: alternates(path, locale),
    openGraph: {
      type,
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
      siteName: SITE_NAME,
      locale: OG_LOCALE[locale],
      alternateLocale: routing.locales.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      title,
      description,
      url: absoluteUrl(path, locale),
      ...(images ? { images } : {}),
    },
    twitter: {
      card: image && image !== "file" ? "summary" : "summary_large_image",
      title,
      description,
      ...(images ? { images: images.map((i) => i.url) } : {}),
    },
  };
}
