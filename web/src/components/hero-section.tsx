import { useTranslations } from "next-intl";
import Link from "next/link";
import { FeaturedPlayerCard } from "@/components/featured-player-card";
import { ScrollToFeedButton } from "@/components/scroll-to-feed-button";

export function HeroSection() {
  const t = useTranslations("home.hero");

  return (
    <section className="relative overflow-hidden border-b border-border bg-background px-6 py-16 sm:px-10 lg:px-16 lg:py-24">
<div className="relative mx-auto flex max-w-6xl items-center justify-between gap-12">
        {/* Left: text */}
        <div className="max-w-lg">
          {/* Badge */}
          <div className="mb-5 flex items-center gap-2">
            <div className="h-5 w-0.5 flex-shrink-0 rounded-sm bg-primary" />
            <span className="text-[11px] font-semibold uppercase tracking-[2px] text-primary">
              POKERLIFE
            </span>
          </div>

          {/* Headline */}
          <h1 className="mb-4 text-4xl font-bold leading-[1.1] text-foreground sm:text-5xl lg:text-[52px]">
            {t("title")}
          </h1>

          {/* Subtitle */}
          <p className="mb-8 text-[15px] leading-relaxed text-foreground/40 lg:max-w-sm">
            {t("subtitle")}
          </p>

          {/* CTAs */}
          <div className="flex flex-wrap gap-3">
            <ScrollToFeedButton label={t("ctaNews")} />
            <Link
              href="/events"
              className="rounded-md border border-foreground/[0.08] bg-foreground/[0.04] px-6 py-2.5 text-sm text-foreground/40 transition-colors hover:border-foreground/[0.15] hover:text-foreground/60"
            >
              {t("ctaEvents")}
            </Link>
          </div>
        </div>

        {/* Right: featured player */}
        <div className="hidden sm:block">
          <FeaturedPlayerCard />
        </div>
      </div>
    </section>
  );
}
