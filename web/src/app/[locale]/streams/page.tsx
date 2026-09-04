"use client";

import { useTranslations, useLocale } from "next-intl";
import { useStreams } from "@/hooks/use-streams";
import { StreamCard } from "@/components/stream-card";

export default function StreamsPage() {
  const t = useTranslations("streams");
  const locale = useLocale();
  const { data: streams, isLoading } = useStreams();

  const live = streams?.filter((s) => s.isLive) ?? [];
  const offline = streams?.filter((s) => !s.isLive) ?? [];

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-10">
        <h1 className="text-4xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mt-2">{t("subtitle")}</p>
      </div>

      {/* Live now */}
      <div className="mb-10">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          {t("live")}
        </h2>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-xl border bg-card overflow-hidden animate-pulse">
                <div className="aspect-video bg-muted" />
                <div className="p-3 flex gap-2 items-center">
                  <div className="w-8 h-8 rounded-full bg-muted shrink-0" />
                  <div className="flex-1 flex flex-col gap-1.5">
                    <div className="h-3 w-28 rounded bg-muted" />
                    <div className="h-2.5 w-20 rounded bg-muted" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : live.length === 0 ? (
          <p className="text-muted-foreground text-sm py-4">
            {locale === "ru" ? "Никто сейчас не стримит" : "Nobody is live right now"}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {live.map((stream) => (
              <StreamCard key={stream.id} stream={stream} locale={locale} />
            ))}
          </div>
        )}
      </div>

      {/* All streamers */}
      {!isLoading && offline.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4">{t("schedule")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {offline.map((stream) => (
              <StreamCard key={stream.id} stream={stream} locale={locale} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
