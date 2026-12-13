"use client";
// «Отказаться» under the counter of a taken quest: progress stays, counting stops until «Взять» again. Padding keeps the
// hit target ≥ 24×24 (the negative margin keeps the layout); keyboard focus moves to «Взять» once dropped.
import { useTranslations } from "next-intl";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useRefocus } from "../model/use-refocus";
import { useToggleQuest } from "../model/use-toggle-quest";

export type DropQuestLinkProps = { questKey: string; title: string };

export const DropQuestLink = ({ questKey, title }: DropQuestLinkProps) => {
  const t = useTranslations("achievements");
  const toggle = useToggleQuest();
  const { ref, leave } = useRefocus(questKey);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={t("dropLabel", { title })}
      disabled={toggle.isPending}
      className={cn(
        "-m-1.5 inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded p-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground disabled:opacity-60",
        FOCUS_RING,
      )}
      onClick={() => {
        leave();
        toggle.mutate({ key: questKey, take: false });
      }}
    >
      {t("drop")}
    </button>
  );
};
