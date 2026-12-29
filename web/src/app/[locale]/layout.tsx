import type { Metadata, Viewport } from "next";
import { Onest, Unbounded } from "next/font/google";
import "../globals.css";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { OG_LOCALE, SITE_ABOUT, SITE_NAME, SITE_URL, absoluteUrl, alternates, type Locale, YOUTUBE_URL } from "@/lib/seo";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { SiteFooter } from "@/components/site-footer";
import { ReferralClaim } from "@/features/claim-referral";
import { LoginTracker } from "@/features/track-login";
import { QuestMarksFlusher } from "@/features/quest-marks";
import { FEED_VIEW_SCRIPT } from "@/features/feed-view";
import { AchievementNotices } from "@/widgets/achievement-notices";
import { GoogleAnalytics } from "@next/third-parties/google";
import { optOutScript } from "@/shared/lib/analytics/opt-out";

/** GA4 measurement id (G-…), baked in at build; unset (local dev, test builds) — no analytics at all. */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

/**
 * Runs in <head> before the first paint: applies the theme next-themes stored ("theme" in localStorage, default
 * dark). next-themes' own script sits inside <body>, too late for a full reload — without this a light flash shows.
 */
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme"),d=t!=="light",e=document.documentElement;e.classList.toggle("dark",d);e.classList.toggle("light",!d);e.style.colorScheme=d?"dark":"light"}catch(_){}`;

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
});

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
});

// Both locales are prerendered; pages under them are static/ISR (revalidated by their fetches).
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "seo" });
  const description = t("siteDescription");
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("siteTitle"), template: `%s | ${SITE_NAME}` },
    description,
    applicationName: SITE_NAME,
    alternates: alternates("/", locale),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: OG_LOCALE[locale],
      alternateLocale: routing.locales.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      title: t("siteTitle"),
      description,
      url: absoluteUrl("/", locale),
      images: [{ url: `/og/${locale}.png`, width: 1200, height: 630, alt: t("siteTitle") }],
    },
    twitter: { card: "summary_large_image", title: t("siteTitle"), description, images: [`/og/${locale}.png`] },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
      yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION,
    },
    // Installed on iOS: full-screen, status bar over the dark header.
    appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  // The site is dark by default and ignores the OS theme, so one colour.
  themeColor: "#0A0910",
  viewportFit: "cover",
};

export default async function LocaleLayout({
  children,
  modal,
  params,
}: {
  children: React.ReactNode;
  /** @modal slot: a post opened from a list, over the current page (see @modal/(.)posts). */
  modal: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as "en" | "ru")) {
    notFound();
  }
  setRequestLocale(locale);

  const messages = await getMessages();
  const description = (await getTranslations({ locale, namespace: "seo" }))("siteDescription");

  return (
    <html
      lang={locale}
      // dark is the default theme: render it on the server so a full reload (e.g. switching ru/en, which changes
      // this root layout) never paints the light ground first; THEME_SCRIPT corrects it before paint for light users
      className={`${onest.variable} ${unbounded.variable} dark h-full antialiased`}
      style={{ colorScheme: "dark" }}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: FEED_VIEW_SCRIPT }} />
        {GA_ID && <script dangerouslySetInnerHTML={{ __html: optOutScript(GA_ID) }} />}
      </head>
      <body className="flex min-h-full flex-col">
        <JsonLd
          data={[
            {
              "@context": "https://schema.org",
              "@type": "Organization",
              "@id": `${SITE_URL}/#organization`,
              name: SITE_NAME,
              url: SITE_URL,
              logo: `${SITE_URL}/icons/icon-512.png`,
              // one description for every page: what the site is, not the page's language
              description: SITE_ABOUT,
              sameAs: [YOUTUBE_URL],
            },
            {
              "@context": "https://schema.org",
              "@type": "WebSite",
              "@id": `${SITE_URL}/#website`,
              name: SITE_NAME,
              alternateName: ["Poker Loop", new URL(SITE_URL).host],
              // Google takes the site name only from a WebSite whose url is the domain root, not /en or /ru
              url: `${SITE_URL}/`,
              // the site as a whole is bilingual; the page's own language is <html lang>
              inLanguage: routing.locales,
              description,
              publisher: { "@id": `${SITE_URL}/#organization` },
            },
          ]}
        />
        <div aria-hidden className="app-aura" />
        <div aria-hidden className="app-grain" />
        <Providers messages={messages} locale={locale}>
          <ReferralClaim />
          <LoginTracker />
          <QuestMarksFlusher />
          <Header />
          <main className="flex-1">{children}</main>
          {/* the footer keeps the bottom space for the mobile tab bar */}
          <SiteFooter />
          <MobileTabBar />
          <AchievementNotices />
          {modal}
        </Providers>
      </body>
      {GA_ID && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  );
}
