"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useFestivals } from "@/hooks/use-festivals";
import { FestivalCard } from "@/components/festival-card";

type Tab = "UPCOMING" | "FINISHED";

function FestivalsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-xl border bg-card p-5 flex items-start gap-4 animate-pulse">
          <div className="w-12 h-12 rounded bg-muted shrink-0" />
          <div className="w-px h-12 bg-border shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-5 w-72 rounded bg-muted" />
            <div className="h-3 w-40 rounded bg-muted" />
          </div>
          <div className="h-6 w-20 rounded-full bg-muted shrink-0" />
        </div>
      ))}
    </div>
  );
}

export default function EventsPage() {
  const t = useTranslations("events");
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>("UPCOMING");

  const { data: festivals, isLoading } = useFestivals(tab);

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="text-4xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mt-2">{t("subtitle")}</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-8 border-b">
        {(["UPCOMING", "FINISHED"] as Tab[]).map((value) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === value
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {value === "UPCOMING" ? t("upcoming") : t("past")}
          </button>
        ))}
      </div>

      {isLoading ? (
        <FestivalsSkeleton />
      ) : !festivals?.length ? (
        <p className="text-muted-foreground text-center py-16">
          {locale === "ru" ? "Событий нет" : "No events found"}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {festivals.map((festival) => (
            <FestivalCard key={festival.id} festival={festival} locale={locale} />
          ))}
        </div>
      )}
    </div>
  );
}
