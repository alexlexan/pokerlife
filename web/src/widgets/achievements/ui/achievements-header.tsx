"use client";
// /achievements header (design dcNNcTIh2C / whC6hHSmBT): «← Назад», title, lead (+ the daily-limit note of quests), and the box «Получено N из 20» + my
// showcase medals — or, for a guest, the sign-in prompt in the same place.
import type { MouseEvent } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { goToSignIn } from "@/shared/api";
import { AchievementMedal, type ShowcaseItem } from "@/entities/achievement";

const BOX = "rounded-[14px] border border-ink/9 bg-surface px-4 py-3.5";
const LABEL = "block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground";

/** This page was reached by an in-app (client) navigation: the document was loaded for another path, so the previous
 *  history entry is ours. */
const cameInApp = (): boolean => {
  if (window.history.length < 2) return false;
  const [nav] = performance.getEntriesByType("navigation");
  if (!nav) return false;
  try {
    return new URL(nav.name).pathname !== window.location.pathname;
  } catch {
    return false;
  }
};

export type AchievementsHeaderProps = {
  total: number;
  earned: number | null;
  showcase: ShowcaseItem[];
  /** my progress failed to load (signed in): say so instead of showing nothing earned */
  progressError: boolean;
};

export const AchievementsHeader = ({ total, earned, showcase, progressError }: AchievementsHeaderProps) => {
  const t = useTranslations("achievements");
  const router = useRouter();
  const { status } = useSession();
  // back where the visitor came from on this site; a direct visit (or a reload) goes to the shop
  const back = (e: MouseEvent) => {
    if (cameInApp()) {
      e.preventDefault();
      router.back();
    }
  };
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10">
      <div>
        <Link href="/shop" onClick={back} className="text-13 font-semibold text-brand-text hover:underline">
          {t("back")}
        </Link>
        <h1 className="mt-3 text-[28px] leading-none md:text-[36px]">{t("title")}</h1>
        <p className="mt-2.5 text-sm leading-normal text-muted-foreground md:hidden">{t("leadShort")}</p>
        <p className="mt-2 hidden max-w-[820px] text-[14.5px] leading-normal text-muted-foreground md:block">
          {t.rich("lead", {
            bronze: (c) => <b className="text-[#B87840] dark:text-[#E6B48A]">{c}</b>,
            silver: (c) => <b className="text-[#6B7785] dark:text-[#E8EEF5]">{c}</b>,
            gold: (c) => <b className="text-[#A87A12] dark:text-[#F7D774]">{c}</b>,
            take: (c) => <span className="rounded-full bg-brand/14 px-2 py-px text-[10.5px] font-bold text-brand-text">{c}</span>,
          })}
        </p>
        <p className="mt-1.5 max-w-[820px] text-xs leading-normal text-muted-foreground md:text-13">{t("limitNote")}</p>
      </div>
      {status === "unauthenticated" ? (
        <div className={cn(BOX, "flex items-center justify-between gap-4 md:max-w-[360px] md:flex-none")}>
          <p className="text-13 text-muted-foreground">{t("signInPrompt")}</p>
          <button type="button" className={pill({ size: "sm" })} onClick={goToSignIn}>
            {t("signIn")}
          </button>
        </div>
      ) : earned !== null ? (
        <div className={cn(BOX, "flex items-center justify-between gap-5 md:flex-none md:justify-start")}>
          <div>
            <span className={LABEL}>{t("earned")}</span>
            <div className="mt-1.5 whitespace-nowrap">
              <b className="font-display text-[26px] leading-none">{earned}</b>
              <span className="text-13 text-muted-foreground"> {t("earnedOf", { total })}</span>
            </div>
          </div>
          {showcase.length > 0 && (
            <>
              <div aria-hidden className="hidden w-px self-stretch bg-ink/10 md:block" />
              <div>
                <span className={cn(LABEL, "hidden md:block")}>{t("showcaseLabel")}</span>
                <div className="flex gap-1.5 md:mt-2">
                  {showcase.map((s) => (
                    <AchievementMedal key={s.key} icon={s.icon} medal={s.medal} size="sm" label={s.title || t("secretTitle")} />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      ) : progressError ? (
        <p role="status" className={cn(BOX, "text-13 text-muted-foreground md:max-w-[360px] md:flex-none")}>
          {t("loadError")}
        </p>
      ) : null}
    </div>
  );
};
