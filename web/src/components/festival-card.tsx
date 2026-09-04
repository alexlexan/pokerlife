"use client";

import { useState } from "react";
import type { Festival } from "@/types/api";

interface FestivalCardProps {
  festival: Festival;
  locale: string;
}

function formatDate(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

function formatDateRange(start: string | null, end: string | null, locale: string) {
  if (!start) return null;
  const s = formatDate(start, locale);
  if (!end || start === end) return s;
  const eDate = new Date(end);
  const year = eDate.getFullYear();
  const e = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(eDate);
  return `${s} – ${e}`;
}

function formatBuyIn(buyIn: number | null, currency: string | null, locale: string) {
  if (!buyIn) return null;
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    style: "currency",
    currency: currency ?? "USD",
    maximumFractionDigits: 0,
  }).format(buyIn);
}

const STATUS_STYLE = {
  UPCOMING: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  ONGOING: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  FINISHED: "bg-muted text-muted-foreground",
};

const STATUS_LABEL: Record<string, Record<string, string>> = {
  ru: { UPCOMING: "Скоро", ONGOING: "Идёт", FINISHED: "Завершён" },
  en: { UPCOMING: "Upcoming", ONGOING: "Live", FINISHED: "Finished" },
};

const SHOW_COUNT = 5;

export function FestivalCard({ festival, locale }: FestivalCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const lang = locale === "ru" ? "ru" : "en";
  const dateRange = formatDateRange(festival.startDate, festival.endDate, locale);
  const statusLabel = STATUS_LABEL[lang][festival.status];

  const visibleEvents = showAll
    ? festival.events
    : festival.events.slice(0, SHOW_COUNT);

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      {/* Festival header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full text-left p-5 flex items-start gap-4 hover:bg-accent/30 transition-colors"
      >
        {/* Date block */}
        <div className="shrink-0 w-12 text-center pt-0.5">
          {festival.startDate ? (
            <>
              <p className="text-xl font-bold leading-none">
                {new Date(festival.startDate).getDate()}
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5">
                {new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
                  month: "short",
                }).format(new Date(festival.startDate))}
              </p>
            </>
          ) : (
            <span className="text-muted-foreground text-sm">—</span>
          )}
        </div>

        <div className="w-px self-stretch bg-border shrink-0" />

        {/* Main info */}
        <div className="flex-1 min-w-0">
          {festival.series && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary mb-1">
              {festival.series}
            </p>
          )}
          <p className="font-semibold text-base leading-snug">{festival.nameEn}</p>
          <p className="text-sm text-muted-foreground mt-1 truncate">
            {[festival.country, festival.location].filter(Boolean).join(" · ")}
          </p>
          {dateRange && (
            <p className="text-xs text-muted-foreground mt-0.5">{dateRange}</p>
          )}
        </div>

        {/* Right: status + count + chevron */}
        <div className="shrink-0 flex flex-col items-end gap-2">
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[festival.status]}`}>
            {statusLabel}
          </span>
          <span className="text-xs text-muted-foreground">
            {festival.events.length}{" "}
            {locale === "ru" ? "турниров" : "tournaments"}
          </span>
          <span className="text-muted-foreground text-xs mt-1">
            {expanded ? "▲" : "▼"}
          </span>
        </div>
      </button>

      {/* Tournament list */}
      {expanded && (
        <div className="border-t divide-y">
          {visibleEvents.map((ev) => {
            const evDate = ev.startDate ? formatDate(ev.startDate, locale) : null;
            const evBuyIn = formatBuyIn(ev.buyIn, ev.currency, locale);
            return (
              <div key={ev.id} className="px-5 py-3 flex items-center gap-3">
                {/* Indent */}
                <div className="w-12 shrink-0 text-right">
                  <span className="text-xs text-muted-foreground">{evDate}</span>
                </div>
                <div className="w-px h-6 bg-border shrink-0" />
                <p className="flex-1 text-sm min-w-0 truncate">{ev.nameEn}</p>
                {evBuyIn && (
                  <span className="text-xs text-muted-foreground shrink-0">{evBuyIn}</span>
                )}
              </div>
            );
          })}

          {festival.events.length > SHOW_COUNT && (
            <div className="px-5 py-3">
              <button
                onClick={() => setShowAll((v) => !v)}
                className="text-sm text-primary hover:underline"
              >
                {showAll
                  ? locale === "ru" ? "Скрыть" : "Show less"
                  : locale === "ru"
                    ? `Показать все ${festival.events.length} турниров`
                    : `Show all ${festival.events.length} tournaments`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
