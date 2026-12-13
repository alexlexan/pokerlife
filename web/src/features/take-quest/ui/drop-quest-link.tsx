"use client";
// «Отказаться» under the counter of a taken quest: progress stays, counting stops until «Взять» again.
import { useTranslations } from "next-intl";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useToggleQuest } from "../model/use-toggle-quest";

export type DropQuestLinkProps = { questKey: string; title: string };

export const DropQuestLink = ({ questKey, title }: DropQuestLinkProps) => {
  const t = useTranslations("achievements");
  const toggle = useToggleQuest();
  return (
    <button
      type="button"
      aria-label={t("dropLabel", { title })}
      disabled={toggle.isPending}
      className={cn(
        "cursor-pointer rounded text-[11px] font-semibold text-muted-foreground hover:text-foreground disabled:opacity-60",
        FOCUS_RING,
      )}
      onClick={() => toggle.mutate({ key: questKey, take: false })}
    >
      {t("drop")}
    </button>
  );
};
