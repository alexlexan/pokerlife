"use client";
// The right side of a quest card (design dcNNcTIh2C / whC6hHSmBT): «Взять» / «N / M» + «Отказаться» / «скоро»; while my
// progress loads, a neutral placeholder instead of «Взять» (the quest may be taken already).
import { useFormatter, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { DropQuestLink, TakeQuestButton } from "@/features/take-quest";
import type { CardProgress, QuestState } from "@/entities/achievement";

export type QuestSideProps = {
  state: "take" | "taken" | "soon";
  questKey: string;
  title: string;
  count: CardProgress["count"];
  /** my progress is still loading: «take» may be wrong */
  pending: boolean;
};

export const QuestSide = ({ state, questKey, title, count, pending }: QuestSideProps) => {
  const t = useTranslations("achievements");
  const format = useFormatter();
  if (state === "soon") {
    return <span className="shrink-0 whitespace-nowrap font-display text-xs font-bold text-muted-foreground">{t("soon")}</span>;
  }
  if (state === "take" && pending) return <span aria-hidden className="h-7 w-14 shrink-0 animate-pulse rounded-full bg-surface-2" />;
  if (state === "take") return <TakeQuestButton questKey={questKey} title={title} />;
  return (
    <span className="flex shrink-0 flex-col items-end gap-1">
      {count && (
        <span className="whitespace-nowrap font-display text-xs font-bold">
          {formatNumber(format, count.value)} / {formatNumber(format, count.target)}
        </span>
      )}
      <DropQuestLink questKey={questKey} title={title} />
    </span>
  );
};

/** States drawn by QuestSide; the rest fall back to the card's usual side. */
export const isQuestSide = (s: QuestState): s is QuestSideProps["state"] => s === "take" || s === "taken" || s === "soon";
