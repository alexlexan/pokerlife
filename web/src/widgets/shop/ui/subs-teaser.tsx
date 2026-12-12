// web/src/widgets/shop/ui/subs-teaser.tsx — the dashed «Скоро: подписки» teaser.
import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

export const SubsTeaser = () => {
  const t = useTranslations("shop.subs");
  return (
    <section id="shop-subs" className="mt-10 flex scroll-mt-24 items-center gap-4 rounded-[20px] border border-dashed border-ink/18 p-5 md:p-6">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-live/16 text-live-text">
        <Sparkles aria-hidden className="size-6" />
      </span>
      <div>
        <h2 className="font-display text-base tracking-[-0.02em] md:text-lg">{t("title")}</h2>
        <p className="mt-1 text-13 text-muted-foreground">{t("text")}</p>
      </div>
    </section>
  );
};
