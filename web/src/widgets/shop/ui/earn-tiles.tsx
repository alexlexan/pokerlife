"use client";
// web/src/widgets/shop/ui/earn-tiles.tsx — «Как заработать»: 5 tiles (desktop row, mobile list); the fifth, «Ачивки», is
// highlighted (design arHZBVq5K_) and shows the catalog size (just «→» until the catalog loads).
import type { ReactNode } from "react";
import { CalendarCheck, GraduationCap, Medal, Target, UserRoundPlus, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useAchievements } from "@/entities/achievement";
import { SectionHead } from "./section-head";

type Earn = {
  key: "daily" | "predict" | "quiz" | "invite" | "achievements";
  icon: LucideIcon;
  amount: string | null;
  href: string | null;
  highlight?: boolean;
};

const EARN: Earn[] = [
  { key: "daily", icon: CalendarCheck, amount: "+10", href: null },
  { key: "predict", icon: Target, amount: null, href: "/predictions" },
  { key: "quiz", icon: GraduationCap, amount: "+10", href: "/learn/quiz" },
  { key: "invite", icon: UserRoundPlus, amount: "10%", href: "/me/predictions" },
  { key: "achievements", icon: Medal, amount: null, href: "/achievements", highlight: true },
];

const TILE = "flex h-full items-center gap-3 rounded-[14px] border border-ink/9 bg-surface p-3.5";
const HIGHLIGHT =
  "border-brand bg-brand/10 shadow-[0_0_22px_-2px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)] hover:border-brand";

export const EarnTiles = () => {
  const t = useTranslations("shop.earn");
  const { data: ach } = useAchievements();
  const value = (key: Earn["key"], amount: string | null): ReactNode =>
    amount ??
    (key === "achievements" ? (
      <>
        {ach && `${ach.total} `}
        <span className="text-xs opacity-70">→</span>
      </>
    ) : (
      t("pool")
    ));
  return (
    <section className="mt-10">
      <SectionHead title={t("title")} note={t("note")} />
      <ul className="grid gap-2.5 sm:grid-cols-2 md:gap-3 lg:grid-cols-3 xl:grid-cols-5">
        {EARN.map(({ key, icon: Icon, amount, href, highlight }) => {
          const body: ReactNode = (
            <>
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-brand/14 text-brand-text">
                <Icon aria-hidden className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <b className="block text-13 font-semibold">{t(key)}</b>
                <span className="block text-xs text-muted-foreground">{t(`${key}Sub`)}</span>
              </span>
              <span className="num whitespace-nowrap text-15 text-brand-text">{value(key, amount)}</span>
            </>
          );
          return (
            <li key={key}>
              {href ? (
                <Link href={href} className={cn(TILE, "transition-colors hover:border-ink/18", highlight && HIGHLIGHT, FOCUS_RING)}>
                  {body}
                </Link>
              ) : (
                <div className={TILE}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
