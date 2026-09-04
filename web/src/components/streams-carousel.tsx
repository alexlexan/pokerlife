"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useStreams } from "@/hooks/use-streams";
import { StreamCard } from "@/components/stream-card";

export function StreamsCarousel() {
  const { data: streams, isLoading } = useStreams();
  const locale = useLocale();
  const t = useTranslations("streams");

  if (!isLoading && !streams?.length) return null;

  return (
    <section className="border-b border-border py-5">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-5 w-0.5 shrink-0 rounded-sm bg-primary" />
            <span className="text-[11px] font-semibold uppercase tracking-[2px] text-primary">
              {t("title")}
            </span>
          </div>
          <Link
            href="/streams"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            {locale === "ru" ? "Смотреть все →" : "See all →"}
          </Link>
        </div>

        {/* Carousel */}
        {isLoading ? (
          <div className="flex gap-3 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="shrink-0 w-[240px] rounded-xl border bg-card overflow-hidden animate-pulse">
                <div className="aspect-video bg-muted" />
                <div className="p-3 flex gap-2 items-center">
                  <div className="w-8 h-8 rounded-full bg-muted shrink-0" />
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div className="h-3 w-24 rounded bg-muted" />
                    <div className="h-2.5 w-16 rounded bg-muted" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            className="flex gap-3 overflow-x-auto"
            style={{ scrollbarWidth: "none" }}
          >
            {streams!.map((stream) => (
              <StreamCard key={stream.id} stream={stream} locale={locale} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
