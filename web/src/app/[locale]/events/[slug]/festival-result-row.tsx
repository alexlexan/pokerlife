import type { FestivalResult } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { localName } from "@/lib/derive";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * One place of a festival event's results. No hooks: the server renders the first rows, the
 * «Show all» island renders the fetched ones with the same markup.
 */
export function FestivalResultRow({
  result: r, currency, locale, placeLabel,
}: { result: FestivalResult; currency: string; locale: string; placeLabel: string }) {
  const top = r.position != null && r.position <= 3;
  return (
    <li className="border-t border-ink/7">
      <Link href={`/players/${r.player.slug}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2/60 md:px-5">
        <span
          aria-label={placeLabel}
          className={cn(
            "num grid h-7 min-w-[34px] place-items-center rounded-full bg-surface-2 px-2 text-13",
            top && "bg-brand text-brand-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--color-brand)_45%,transparent)]",
          )}
        >
          {r.position ?? "—"}
        </span>
        <Avatar src={r.player.photoUrl} name={localName(r.player, locale)} className="size-9 ring-2 ring-brand ring-offset-2 ring-offset-surface" />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
          {r.player.flagEmoji && <span className="mr-1.5">{r.player.flagEmoji}</span>}
          {localName(r.player, locale)}
        </span>
        <b className="num text-sm md:text-15">{r.prize != null ? formatMoney(r.prize, r.currency ?? currency, locale) : "—"}</b>
      </Link>
    </li>
  );
}
