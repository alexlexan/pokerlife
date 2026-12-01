import type { Festival } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Tile } from "@/components/ui/tile";
import { Countdown } from "@/components/events/countdown";
import { localName } from "@/lib/derive";

export function NextEventTile({ festival, locale, label }: { festival: Festival; locale: string; label: string }) {
  const name = localName(festival, locale);
  return (
    <Tile className="flex h-full flex-col bg-[radial-gradient(220px_140px_at_100%_0%,color-mix(in_srgb,var(--live)_22%,transparent),transparent_70%),var(--surface)] p-3.5 lg:p-5">
      <span className="eyebrow text-[10px] lg:text-[11px]">{label}</span>
      <h3 className="mt-2 line-clamp-2 text-[13px] leading-tight lg:text-xl"><Link href={`/events/${festival.slug}`} className="hover:underline">{name}</Link></h3>
      {festival.startDate && <Countdown target={festival.startDate} className="mt-auto" />}
    </Tile>
  );
}
