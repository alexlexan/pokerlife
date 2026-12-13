"use client";
// «Взять» on a quest card (design dcNNcTIh2C `.btn`): an accent pill; a guest goes to sign-in. Disabled while the session
// loads (a signed-in user would be sent to sign-in). Keyboard focus moves to «Отказаться» once taken (use-refocus.ts).
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { goToSignIn } from "@/shared/api";
import { useRefocus } from "../model/use-refocus";
import { useToggleQuest } from "../model/use-toggle-quest";

export type TakeQuestButtonProps = { questKey: string; title: string };

export const TakeQuestButton = ({ questKey, title }: TakeQuestButtonProps) => {
  const t = useTranslations("achievements");
  const { status } = useSession();
  const toggle = useToggleQuest();
  const { ref, leave } = useRefocus(questKey);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={t("takeLabel", { title })}
      disabled={toggle.isPending || status === "loading"}
      className={cn(pill({ size: "sm" }), "h-7 shrink-0 px-3 text-xs font-bold disabled:opacity-60")}
      onClick={() => {
        if (status !== "authenticated") return goToSignIn();
        leave();
        toggle.mutate({ key: questKey, take: true });
      }}
    >
      {t("take")}
    </button>
  );
};
