import type { Event } from "@/types/api";

interface EventCardProps {
  event: Event;
  locale: string;
}

function formatDateRange(
  startDate: string | null,
  endDate: string | null,
  locale: string
): string {
  if (!startDate) return "—";
  const lang = locale === "ru" ? "ru-RU" : "en-US";
  const fmt = (d: string) =>
    new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" }).format(
      new Date(d)
    );
  if (!endDate || startDate === endDate) return fmt(startDate);
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    const day1 = new Intl.DateTimeFormat(lang, { day: "numeric" }).format(start);
    const day2End = new Intl.DateTimeFormat(lang, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(end);
    return `${day1} – ${day2End}`;
  }
  return `${fmt(startDate)} – ${fmt(endDate)}`;
}

function statusBadge(status: Event["status"], locale: string) {
  const labels =
    locale === "ru"
      ? { UPCOMING: "Скоро", ONGOING: "Идёт", FINISHED: "Завершён" }
      : { UPCOMING: "Upcoming", ONGOING: "Live", FINISHED: "Finished" };
  const colors = {
    UPCOMING: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    ONGOING: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    FINISHED: "bg-muted text-muted-foreground",
  };
  return { label: labels[status], color: colors[status] };
}

export function EventCard({ event, locale }: EventCardProps) {
  const dateStr = formatDateRange(event.startDate, event.endDate, locale);
  const { label, color } = statusBadge(event.status, locale);

  const buyInStr = event.buyIn
    ? new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
        style: "currency",
        currency: event.currency ?? "USD",
        maximumFractionDigits: 0,
      }).format(event.buyIn)
    : null;

  return (
    <div className="rounded-xl border bg-card p-4 flex items-center gap-4 hover:border-primary/30 transition-colors">
      {/* Date block */}
      <div className="shrink-0 w-12 text-center">
        {event.startDate ? (
          <>
            <p className="text-lg font-bold leading-none">
              {new Date(event.startDate).getDate()}
            </p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5">
              {new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
                month: "short",
              }).format(new Date(event.startDate))}
            </p>
          </>
        ) : (
          <span className="text-muted-foreground text-sm">—</span>
        )}
      </div>

      {/* Divider */}
      <div className="w-px h-10 bg-border shrink-0" />

      {/* Main info */}
      <div className="flex-1 min-w-0">
        {event.series && (
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary mb-0.5">
            {event.series}
          </p>
        )}
        <p className="text-sm font-medium truncate">{event.nameEn}</p>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">
          {[event.country, event.location].filter(Boolean).join(" · ")}
          {dateStr && <span className="ml-2 opacity-70">{dateStr}</span>}
        </p>
      </div>

      {/* Right side */}
      <div className="shrink-0 flex flex-col items-end gap-1.5">
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${color}`}>
          {label}
        </span>
        {buyInStr && (
          <span className="text-xs text-muted-foreground">{buyInStr}</span>
        )}
      </div>
    </div>
  );
}
