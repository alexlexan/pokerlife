// «Путь новичка» (STRATEGY_PATH): the aside card with step dots and the «Дальше» block after the FAQ (frame v1YALQXqSr).
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BANNER_CTA } from "./blocks";

export function PathAside({ step, total, nextTitle }: { step: number; total: number; nextTitle?: string }) {
  const t = useTranslations("strategy.path");
  return (
    <div className="mt-3 rounded-[14px] border border-line bg-surface p-4">
      <span className="eyebrow">{t("title")}</span>
      <b className="mt-1.5 block text-sm">{t("step", { n: step, total })}</b>
      <div aria-hidden className="mt-2 flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < step ? "h-1.5 w-7 rounded-full bg-brand-solid" : "h-1.5 w-7 rounded-full bg-line"} />
        ))}
      </div>
      {nextTitle && <span className="mt-2.5 block text-[12.5px] text-muted-foreground">{t("next", { title: nextTitle })}</span>}
    </div>
  );
}

export function PathNext({ step, total, next }: { step: number; total: number; next: { slug: string; title: string; card: string } }) {
  const t = useTranslations("strategy.path");
  return (
    <div className="mt-10 flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 md:mt-14 md:flex-row md:items-center md:px-[22px]">
      <div className="flex-1">
        <span className="eyebrow">{t("title")} · {t("step", { n: step, total })}</span>
        <div aria-hidden className="mt-2.5 flex gap-1.5 lg:hidden">
          {Array.from({ length: total }, (_, i) => (
            <i key={i} className={i < step ? "h-1.5 flex-1 rounded-full bg-brand-solid" : "h-1.5 flex-1 rounded-full bg-line"} />
          ))}
        </div>
        <b className="mt-1.5 block font-display text-xl">{t("next", { title: next.title })}</b>
        <p className="mt-1 text-sm text-ink/82">{next.card}</p>
      </div>
      <Link href={`/learn/strategy/${next.slug}`} className={BANNER_CTA}>{t("cta")}</Link>
    </div>
  );
}
