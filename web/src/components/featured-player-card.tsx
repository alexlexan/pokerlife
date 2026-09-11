import Image from "next/image";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import type { Player, PlayerDetail } from "@/types/api";

function formatPrize(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${Math.round(amount / 1_000)}K`;
  return `$${amount}`;
}

function formatPosition(pos: number): string {
  if (pos === 1) return "1-е место";
  if (pos === 2) return "2-е место";
  if (pos === 3) return "3-е место";
  return `${pos}-е место`;
}

export async function FeaturedPlayerCard() {
  try {
    const players = await apiFetch<Player[]>("/players");
    if (!players.length) return null;

    const top = players[0];
    const detail = await apiFetch<PlayerDetail>(`/players/${top.slug}`);

    const lastResult = detail.results[0] ?? null;
    const name = top.nameRu ?? top.nameEn;
    const prize = top.totalLive ?? 0;

    return (
      <Link
        href={`/players/${top.slug}`}
        className="group block w-full shrink-0 overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40 "
      >
        {/* Top gradient area with avatar */}
        <div className="relative flex items-center justify-center bg-linear-to-br from-primary/15 to-primary/5 py-5">
          <span className="absolute left-3 top-3 rounded bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
            Featured
          </span>
          {top.photoUrl ? (
            <Image
              src={top.photoUrl}
              alt={name}
              width={64}
              height={64}
              className="h-16 w-16 rounded-full border-2 border-primary/40 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary/40 bg-primary/20 text-2xl font-bold text-primary">
              {name[0]}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="p-4">
          <div className="mb-0.5 text-sm font-bold text-foreground group-hover:text-primary transition-colors">
            {name}
          </div>
          <div className="mb-3 text-[11px] text-muted-foreground">
            {top.flagEmoji && `${top.flagEmoji} `}
            {top.country ?? "—"}
          </div>

          {/* Last result */}
          {lastResult ? (
            <div className="rounded-lg bg-muted px-3 py-2.5">
              <div className="mb-1 text-[9px] uppercase tracking-wide text-muted-foreground">
                Последний результат
              </div>
              <div className="mb-1 truncate text-[11px] font-semibold text-foreground">
                {lastResult.tournamentName ?? lastResult.seriesName ?? "—"}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">
                  {lastResult.position
                    ? formatPosition(lastResult.position)
                    : "—"}
                </span>
                {lastResult.prize != null && (
                  <span className="text-xs font-bold text-primary">
                    {formatPrize(lastResult.prize)}
                  </span>
                )}
              </div>
            </div>
          ) : prize > 0 ? (
            <div className="rounded-lg bg-muted px-3 py-2.5 text-center">
              <div className="text-lg font-bold text-primary">
                {formatPrize(prize)}
              </div>
              <div className="text-[9px] uppercase tracking-wide text-muted-foreground">
                Выиграно live
              </div>
            </div>
          ) : null}
        </div>
      </Link>
    );
  } catch (err) {
    console.error("[FeaturedPlayerCard] Failed to load:", err);
    return null;
  }
}
