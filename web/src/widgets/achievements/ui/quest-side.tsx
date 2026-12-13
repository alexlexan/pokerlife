"use client";
// The right side of a quest card (design dcNNcTIh2C / whC6hHSmBT): «Взять» / «N / M» + «Отказаться» / «скоро».
import { useFormatter, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { DropQuestLink, TakeQuestButton } from "@/features/take-quest";
import type { CardProgress, QuestState } from "@/entities/achievement";

export type QuestSideProps = { state: "take" | "taken" | "soon"; questKey: string; title: string; count: CardProgress["count"] };

export const QuestSide = ({ state, questKey, title, count }: QuestSideProps) => {
  const t = useTranslations("achievements");
  const format = useFormatter();
  if (state === "soon") {
    return <span className="shrink-0 whitespace-nowrap font-display text-xs font-bold text-muted-foreground">{t("soon")}</span>;
  }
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
