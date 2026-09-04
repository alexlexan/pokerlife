"use client";

import { useTranslations, useLocale } from "next-intl";
import { usePlayers } from "@/hooks/use-players";
import { PlayerCard } from "@/components/player-card";
import { useState } from "react";

export default function PlayersPage() {
  const t = useTranslations("players");
  const locale = useLocale();
  const { data: players, isLoading } = usePlayers();
  const [search, setSearch] = useState("");

  const filtered = players?.filter((p) => {
    if (!search) return true;
    const name = locale === "ru" && p.nameRu ? p.nameRu : p.nameEn;
    return name.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="text-4xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mt-2">{t("subtitle")}</p>
      </div>

      {/* Search */}
      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <input
          type="text"
          placeholder={locale === "ru" ? "Поиск игрока..." : "Search player..."}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="rounded-xl border bg-card p-4 flex flex-col items-center gap-3 animate-pulse">
              <div className="w-16 h-16 rounded-full bg-muted" />
              <div className="h-4 w-24 rounded bg-muted" />
              <div className="h-3 w-16 rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : filtered?.length === 0 ? (
        <p className="text-muted-foreground text-center py-16">
          {locale === "ru" ? "Игроки не найдены" : "No players found"}
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered?.map((player) => (
            <PlayerCard key={player.id} player={player} locale={locale} />
          ))}
        </div>
      )}

      {players && players.length > 0 && (
        <p className="text-xs text-muted-foreground mt-8 text-center">
          {players.length} {locale === "ru" ? "игроков" : "players"}
        </p>
      )}
    </div>
  );
}
