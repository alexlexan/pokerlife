// StrategyCard (Doop cxz6t9axp9): a strategy article on the hub and under «Читайте также».
import { useTranslations } from "next-intl";
import type { StrategyGroup } from "@/content/learn/strategy/types";
import type { Level } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

const LEVEL: Record<Level, string> = {
  beginner: "bg-live/16 text-live-text",
  intermediate: "bg-surface-2 text-ink",
  advanced: "bg-brand/18 text-brand-text",
};

export function StrategyCard(p: {
  slug: string;
  group: StrategyGroup;
  title: string;
  card: string;
  level: Level;
  minutes: number;
  /** Number in the «С чего начать» path; omitted elsewhere. */
  step?: number;
}) {
  const t = useTranslations();
  return (
    <Link
      href={`/learn/strategy/${p.slug}`}
      className={cn(
        "flex h-full flex-col gap-2 rounded-lg border border-line bg-surface p-[18px] transition-colors hover:border-brand/55",
        FOCUS_RING,
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="eyebrow min-w-0 truncate">{t(`strategy.group.${p.group}`)}</span>
        <span className={cn("inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-full px-[9px] text-[11.5px] font-semibold", LEVEL[p.level])}>
          {t(`strategy.level.${p.level}`)}
        </span>
      </span>
      {p.step !== undefined && <i className="font-display text-[28px] leading-none text-brand-text not-italic">{p.step}</i>}
      <b className="font-display text-lg leading-[1.2]">{p.title}</b>
      <span className="text-[13.5px] leading-normal text-muted-foreground">{p.card}</span>
      <span className="mt-auto text-[12.5px] font-semibold text-muted-foreground">{t("learn.minutes", { n: p.minutes })}</span>
    </Link>
  );
}
