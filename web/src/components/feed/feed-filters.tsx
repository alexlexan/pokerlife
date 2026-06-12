"use client";

import { useTranslations } from "next-intl";
import { usePlayers } from "@/hooks/use-players";
import { CATEGORIES } from "./category-colors";

interface Props {
  category: string | undefined;
  playerId: string | undefined;
  onCategoryChange: (category: string | undefined) => void;
  onPlayerChange: (playerId: string | undefined) => void;
}

export function FeedFilters({ category, playerId, onCategoryChange, onPlayerChange }: Props) {
  const t = useTranslations("feed");
  const { data: players } = usePlayers();

  return (
    <div className="flex items-center gap-2 overflow-x-auto py-1" style={{ scrollbarWidth: "none" }}>
      {/* Category chips */}
      <button
        onClick={() => onCategoryChange(undefined)}
        className={[
          "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors",
          !category
            ? "bg-primary text-white"
            : "border border-border bg-transparent text-muted-foreground hover:text-foreground",
        ].join(" ")}
      >
        {t("all")}
      </button>

      {CATEGORIES.map((cat) => (
        <button
          key={cat}
          onClick={() => onCategoryChange(cat === category ? undefined : cat)}
          className={[
            "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap",
            category === cat
              ? "bg-primary text-white"
              : "border border-border bg-transparent text-muted-foreground hover:text-foreground",
          ].join(" ")}
        >
          {t(`categories.${cat}` as any)}
        </button>
      ))}

      {/* Divider */}
      <div className="mx-1 h-5 w-px shrink-0 bg-border" />

      {/* Player dropdown */}
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground whitespace-nowrap">{t("player")}</span>
        <select
          value={playerId ?? ""}
          onChange={(e) => onPlayerChange(e.target.value || undefined)}
          className="rounded-lg border border-border bg-background px-3 py-1.5 text-[11px] text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
        >
          <option value="">{t("allPlayers")}</option>
          {players?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nameRu ?? p.nameEn}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
