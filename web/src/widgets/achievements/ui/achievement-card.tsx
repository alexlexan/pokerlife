"use client";
// One achievement, a compact row (design dcNNcTIh2C `.a`): medal (named by the tier reached), title + reward, description
// with the thresholds, a «Новое» pill + accent border on a tier reached since the last visit, a 4px bar while in progress,
// and on the right the counter / «через N дней» («Год с нами») / «✓ получено» / «—» / «???»; quests: the daily limit in
// the description tail, today's count (or «на сегодня всё») while taken, and «Взять» / «N / M + Отказаться» / «скоро»
// on the right (quest-side.tsx).
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AchievementMedal, cardProgress, questState, questToday, type CardProgress } from "@/entities/achievement";
import type { Achievement, MyAchievement } from "@/types/api";
import { QuestSide, isQuestSide } from "./quest-side";

export type AchievementCardProps = {
  item: Achievement;
  mine: MyAchievement | undefined;
  seenAt: number | null;
  /** days left until it can be earned («Год с нами»), shown instead of the counter */
  countdown: number | null;
  /** my progress is still loading (quest cards show a placeholder instead of «Взять») */
  minePending: boolean;
};

export const AchievementCard = ({ item, mine, seenAt, countdown, minePending }: AchievementCardProps) => {
  const t = useTranslations("achievements");
  const en = useLocale() === "en";
  const format = useFormatter();
  const p = cardProgress(item, mine, seenAt);
  const hidden = item.title === null;
  const title = (en ? item.titleEn : item.title) ?? t("secretTitle");
  const steps = item.tiers.map((s) => (s.label ? (en ? s.labelEn : s.label) : formatNumber(format, s.threshold)));
  const text = (en ? item.descriptionEn : item.description) ?? t("secretDescription");
  const quest = questState(item, mine);
  const today = questToday(item, mine);
  const limit = item.quest && item.dailyCap ? t("dailyCap", { cap: item.dailyCap }) : null;
  const description = [text, item.tiers.length > 1 ? steps.join(" / ") : null, limit].filter(Boolean).join(" · ");
  const reward = item.tiers.map((s) => `+${formatNumber(format, s.points)}`).join(" / ");
  const dim = (!p.started && !p.received) || quest === "soon";
  return (
    <li
      id={item.key}
      className={cn(
        "flex scroll-mt-24 items-center gap-3 rounded-xl border border-ink/9 bg-surface px-3 py-2.5",
        (p.isNew || quest === "taken") && "border-brand/45",
      )}
    >
      <AchievementMedal icon={item.icon} medal={p.medal} size="md" label={t(`medal.${p.medal}`)} />
      <div className="min-w-0 flex-1">
        {/* a narrow card: the reward wraps under the title instead of cutting it («Чемпион ме…») */}
        <div className={cn("flex flex-wrap items-baseline gap-x-2", dim && "opacity-60")}>
          <b className="min-w-0 text-[13.5px] font-bold break-words">{title}</b>
          <span className="shrink-0 whitespace-nowrap font-display text-[11px] font-semibold text-live-text">{reward}</span>
          {p.isNew && (
            <span className="shrink-0 self-center rounded-full bg-brand/14 px-1.5 py-px text-[10px] font-bold leading-[1.5] text-brand-text">
              {t("new")}
            </span>
          )}
        </div>
        <p className={cn("mt-px line-clamp-2 text-xs leading-[1.35] text-muted-foreground", dim && "opacity-60")}>{description}</p>
        {today && (
          <p className="mt-0.5 text-[11px] font-semibold leading-[1.35] text-muted-foreground">
            {today.capped ? t("todayCapped") : t("today", { value: today.today, cap: today.cap })}
          </p>
        )}
        {p.pct !== null && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2">
            <i className="block h-full rounded-full bg-linear-to-r from-brand to-live" style={{ width: `${Math.round(p.pct * 100)}%` }} />
          </div>
        )}
      </div>
      {isQuestSide(quest) ? (
        <QuestSide state={quest} questKey={item.key} title={title} count={p.count} pending={minePending} />
      ) : (
        <Side p={p} hidden={hidden} reached={p.tier > 0 ? steps[p.tier - 1] : null} countdown={countdown} />
      )}
    </li>
  );
};

type SideProps = { p: CardProgress; hidden: boolean; reached: string | null; countdown: number | null };

const Side = ({ p, hidden, reached, countdown }: SideProps) => {
  const t = useTranslations("achievements");
  const format = useFormatter();
  const muted = "text-muted-foreground";
  const base = "shrink-0 whitespace-nowrap font-display text-xs font-bold";
  if (p.received) {
    return (
      <span className={cn(base, "text-[11px] text-emerald-600 dark:text-[#7BD88F]")}>
        <span aria-hidden>✓</span>
        <span className="sr-only md:not-sr-only md:ml-1">{t("received")}</span>
      </span>
    );
  }
  if (hidden) return <span className={cn(base, muted)}>???</span>;
  if (countdown !== null) return <span className={cn(base, muted)}>{t("inDays", { days: countdown })}</span>;
  if (p.count) {
    return (
      <span className={cn(base, !p.started && muted)}>
        {formatNumber(format, p.count.value)} / {formatNumber(format, p.count.target)}
      </span>
    );
  }
  // labelled tiers (month-champion): the place reached, or «—»
  return <span className={cn(base, !reached && muted)}>{reached ?? "—"}</span>;
};
