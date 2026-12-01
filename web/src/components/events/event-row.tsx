import { Link } from "@/i18n/navigation";
import type { Festival } from "@/types/api";

export function EventRow({ festival, locale }: { festival: Festival; locale: string }) {
  const name = (locale === "ru" && festival.nameRu) || festival.nameEn;
  const date = festival.startDate ? new Date(festival.startDate) : null;
  const month = date
    ? new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", { month: "short", timeZone: "UTC" })
        .format(date)
        .replace(".", "")
        .toUpperCase()
    : "—";

  return (
    <Link href={`/events/${festival.slug}`} className="flex items-center gap-3 hover:opacity-80">
      <div className="flex h-[50px] w-[46px] shrink-0 flex-col items-center justify-center rounded-xl bg-surface-2 leading-none">
        <b className="num text-[17px]">{date ? String(date.getUTCDate()).padStart(2, "0") : "—"}</b>
        <span className="mt-1 text-[10px] text-muted-foreground">{month}</span>
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold">{name}</div>
        {festival.location && <div className="truncate text-[13px] text-muted-foreground">{festival.location}</div>}
      </div>
    </Link>
  );
}
