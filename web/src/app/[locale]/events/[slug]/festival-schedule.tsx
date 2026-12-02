"use client";

import { Fragment, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { pill } from "@/components/ui/pill";

type Filter = "all" | "main" | string; // string = a game type
/** Days shown before «Show all» on a long schedule. */
const COLLAPSED_DAYS = 4;
const COLLAPSE_FROM = 20;

export interface ScheduleDay {
  key: string;
  /** Heading: the venue-zone date, or «date TBD». */
  label: string;
  events: { id: string; game: string | null; main: boolean }[];
}

/**
 * Filters and «Show all» over the server-rendered schedule: `rows` are the tournament rows by event id,
 * the island only picks which to show. Collapsed days stay in the HTML, hidden.
 */
export function ScheduleFilter({
  days, rows, games, hasMain, total,
}: { days: ScheduleDay[]; rows: Record<string, ReactNode>; games: string[]; hasMain: boolean; total: number }) {
  const t = useTranslations("events");
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState(false);

  const shown = days
    .map((d) => ({ ...d, events: d.events.filter((e) => (filter === "all" ? true : filter === "main" ? e.main : e.game === filter)) }))
    .filter((d) => d.events.length > 0);
  const collapsed = !expanded && filter === "all" && total >= COLLAPSE_FROM && shown.length > COLLAPSED_DAYS;

  return (
    <div className="min-w-0">
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>{t("filterAll")}</Chip>
        {hasMain && <Chip active={filter === "main"} onClick={() => setFilter("main")}>{t("filterMain")}</Chip>}
        {games.length > 1 && games.map((g) => (
          <Chip key={g} active={filter === g} onClick={() => setFilter(g)}>{g}</Chip>
        ))}
      </div>

      {shown.map((day, i) => (
        <section key={day.key || "tbd"} hidden={collapsed && i >= COLLAPSED_DAYS}>
          <div className="mb-3 mt-7 flex items-baseline gap-3.5 after:h-px after:flex-1 after:bg-ink/9">
            <h2 className="text-lg first-letter:uppercase md:text-xl">{day.label}</h2>
            <span className="eyebrow">{t("eventsCount", { count: day.events.length })}</span>
          </div>
          <ul className="flex flex-col gap-2">{day.events.map((e) => <Fragment key={e.id}>{rows[e.id]}</Fragment>)}</ul>
        </section>
      ))}

      {collapsed && (
        <div className="mt-5 text-center">
          <button type="button" onClick={() => setExpanded(true)} className={pill({ tone: "ghost", size: "md" })}>
            {t("showAllEvents", { count: total })}
          </button>
        </div>
      )}
    </div>
  );
}
