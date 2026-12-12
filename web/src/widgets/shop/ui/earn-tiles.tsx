// web/src/widgets/shop/ui/earn-tiles.tsx — «Как заработать»: 4 tiles (desktop row, mobile list).
import type { ReactNode } from "react";
import { CalendarCheck, GraduationCap, Target, UserRoundPlus, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { SectionHead } from "./section-head";

type Earn = { key: "daily" | "predict" | "quiz" | "invite"; icon: LucideIcon; amount: string | null; href: string | null };

const EARN: Earn[] = [
  { key: "daily", icon: CalendarCheck, amount: "+10", href: null },
  { key: "predict", icon: Target, amount: null, href: "/predictions" },
  { key: "quiz", icon: GraduationCap, amount: "+10", href: "/learn/quiz" },
  { key: "invite", icon: UserRoundPlus, amount: "10%", href: "/me/predictions" },
];

const TILE = "flex items-center gap-3 rounded-[14px] border border-ink/9 bg-surface p-3.5";

export const EarnTiles = () => {
  const t = useTranslations("shop.earn");
  return (
    <section className="mt-10">
      <SectionHead title={t("title")} note={t("note")} />
      <ul className="grid gap-2.5 md:grid-cols-4 md:gap-3">
        {EARN.map(({ key, icon: Icon, amount, href }) => {
          const body: ReactNode = (
            <>
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-brand/14 text-brand-text">
                <Icon aria-hidden className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-13 font-semibold">{t(key)}</b>
                <span className="block text-xs text-muted-foreground">{t(`${key}Sub`)}</span>
              </span>
              <span className="num text-15 text-brand-text">{amount ?? t("pool")}</span>
            </>
          );
          return (
            <li key={key}>
              {href ? (
                <Link href={href} className={cn(TILE, "transition-colors hover:border-ink/18", FOCUS_RING)}>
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
