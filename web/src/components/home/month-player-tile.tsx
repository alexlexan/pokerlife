import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { Player } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { formatMoney } from "@/lib/derive";
import { cn } from "@/lib/utils";

export function MonthPlayerTile({ player, locale, label }: { player: Player; locale: string; label: string }) {
  const name = (locale === "ru" && player.nameRu) || player.nameEn;
  return (
    <Link href={`/players/${player.slug}`} className="block h-full">
      <Tile
        className={cn(
          "flex h-full flex-col p-3.5 transition-transform motion-safe:hover:-translate-y-[3px] lg:p-0",
          player.photoUrl && "lg:grid lg:grid-cols-[132px_1fr]",
        )}
      >
        {player.photoUrl && (
          <div className="relative hidden lg:block">
            <Image src={player.photoUrl} alt={name} fill sizes="132px" unoptimized className="object-cover" />
          </div>
        )}
        <div className="flex h-full flex-col lg:px-5 lg:py-5">
          <span className="eyebrow text-[10px] lg:text-[11px]">{label}</span>
          <h3 className="mt-2 line-clamp-2 text-[13px] leading-tight lg:text-xl">{name}</h3>
          {(player.monthEarnings ?? player.totalLive) != null && (
            <div className="num mt-auto text-2xl text-brand lg:text-[30px]">
              {formatMoney((player.monthEarnings ?? player.totalLive)!, "USD", locale, true)}
            </div>
          )}
        </div>
      </Tile>
    </Link>
  );
}
