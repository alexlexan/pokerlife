import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import type { Post } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { ApiError, apiFetchWithError } from "@/lib/api";
import { JsonLd } from "@/components/seo/json-ld";
import { PostPageView } from "@/components/feed/post-page-view";
import { isVideoUrl, postSourceName, postText, postHeadline } from "@/lib/derive";
import { OG_LOCALE, SITE_NAME, SITE_URL, absoluteUrl, alternates, metaDescription, type Locale } from "@/lib/seo";
import { revalidate } from "@/lib/server-data";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

interface Params {
  params: Promise<{ locale: string; slug: string }>;
}

/** One request per render: shared by generateMetadata and the page. */
const getPost = cache(async (slug: string): Promise<Post | null> => {
  try {
    return await apiFetchWithError<Post>(`/posts/${encodeURIComponent(slug)}`, undefined, revalidate(60));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
});

/** Everything SEO needs about a post in one place. */
function describe(post: Post, locale: Locale) {
  const text = postText(post, locale);
  const { title, excerpt } = postHeadline(post, locale);
  const source = postSourceName(post, locale);
  const path = `/posts/${post.slug}`;
  const available: Locale[] = post.textEn ? ["ru", "en"] : ["ru"];
  const image = post.mediaUrls.find((u) => !isVideoUrl(u));
  return {
    path,
    available,
    // Content language: /en of an untranslated post still shows the Russian original.
    contentLocale: (locale === "en" && post.textEn ? "en" : "ru") as Locale,
    title: title || source,
    description: metaDescription(excerpt || text) || title || source,
    source,
    image: image ? new URL(image, SITE_URL).href : undefined,
    canonical: absoluteUrl(path, available.includes(locale) ? locale : "ru"),
  };
}

// No paths at build time: each one is rendered on first visit, then served from cache (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const post = await getPost(slug);
  if (!post) return {};
  const t = await getTranslations({ locale, namespace: "seo" });
  const d = describe(post, locale);
  const title = t("post.title", { title: d.title });
  // Posts without a photo still get a large social card: the site's default one.
  const images = d.image
    ? [{ url: d.image, alt: d.title }]
    : [{ url: `/og/${d.contentLocale}.png`, width: 1200, height: 630, alt: d.title }];

  return {
    title,
    description: d.description,
    alternates: alternates(d.path, locale, d.available),
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: OG_LOCALE[d.contentLocale],
      url: d.canonical,
      title,
      description: d.description,
      publishedTime: post.createdAt,
      modifiedTime: post.updatedAt ?? post.createdAt,
      authors: post.player ? [absoluteUrl(`/players/${post.player.slug}`, locale)] : undefined,
      images,
    },
    twitter: { card: "summary_large_image", title, description: d.description, images: images.map((i) => i.url) },
  };
}

export default async function PostPage({ params }: Params) {
  const { locale: l, slug } = await params;
  setRequestLocale(l);
  const locale = l as Locale;
  const post = await getPost(slug);
  if (!post) notFound();

  const [tFeed, tNav] = await Promise.all([
    getTranslations({ locale, namespace: "feed" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  const d = describe(post, locale);
  const headline = d.title.length > 110 ? `${d.title.slice(0, 109).trimEnd()}…` : d.title;

  return (
    <div className={cn(PAGE, "pt-4 pb-16 md:pt-8")}>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline,
            description: d.description,
            ...(d.image ? { image: [d.image] } : {}),
            datePublished: post.createdAt,
            dateModified: post.updatedAt ?? post.createdAt,
            inLanguage: d.contentLocale,
            author: post.player
              ? { "@type": "Person", name: d.source, url: absoluteUrl(`/players/${post.player.slug}`, locale) }
              : { "@type": "Organization", name: d.source },
            publisher: { "@id": `${SITE_URL}/#organization` },
            mainEntityOfPage: { "@type": "WebPage", "@id": d.canonical },
            url: d.canonical,
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: tNav("home"), item: absoluteUrl("/", locale) },
              { "@type": "ListItem", position: 2, name: headline, item: d.canonical },
            ],
          },
        ]}
      />
      <nav aria-label="breadcrumb" className="mx-auto mb-4 w-full max-w-[720px]">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
          {tFeed("title")}
        </Link>
      </nav>
      <PostPageView post={post} />
    </div>
  );
}
