"use client";

import { useState } from "react";
import { Bug, ExternalLink, Spade } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { NAV_ITEMS } from "@/components/header-nav";
import { FeedbackDialog } from "@/components/feedback/feedback-dialog";
import { YOUTUBE_URL } from "@/lib/seo";
import { PAGE, FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

const LINK = cn("inline-flex w-fit items-center gap-1.5 rounded-sm transition-colors hover:text-brand", FOCUS_RING);

/** Site footer (Doop `SiteFooter`): logo + tagline, sections, «Партнёрам», our YouTube channel and «Сообщить о проблеме». */
export function SiteFooter() {
  const t = useTranslations("footer");
  const nav = useTranslations("nav");
  const [bugOpen, setBugOpen] = useState(false);

  return (
    // pb-24 on phones: the fixed mobile tab bar covers the bottom of the page
    <footer className="mt-16 border-t border-line pb-24 md:mt-20 md:pb-0">
      <div className={cn(PAGE, "grid gap-8 pt-10 pb-7 md:grid-cols-[1fr_auto] md:gap-x-14 md:gap-y-6")}>
        <div className="flex flex-col gap-2">
          <Link href="/" className={cn("flex w-fit items-center gap-2 font-display text-[22px] font-bold tracking-[-0.03em]", FOCUS_RING)}>
            <Spade className="size-5 fill-brand text-brand" />
            PokerLoop
          </Link>
          <p className="text-sm text-muted-foreground">{t("tagline")}</p>
        </div>

        <nav className="grid grid-cols-2 gap-8 text-sm md:flex md:gap-16" aria-label={t("label")}>
          <div className="flex flex-col gap-2.5">
            <span className="eyebrow mb-0.5">{t("sections")}</span>
            {NAV_ITEMS.map(({ key, href }) => (
              <Link key={key} href={href} className={LINK}>
                {nav(key)}
              </Link>
            ))}
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="eyebrow mb-0.5">{t("service")}</span>
            <Link href="/partners" className={cn(LINK, "font-semibold text-brand hover:opacity-80")}>
              {t("partners")}
            </Link>
            <a href={YOUTUBE_URL} target="_blank" rel="noopener" className={LINK}>
              YouTube
              <ExternalLink className="size-3.5 shrink-0" />
            </a>
            <button type="button" onClick={() => setBugOpen(true)} className={cn(LINK, "cursor-pointer text-left")}>
              <Bug className="size-3.5 shrink-0" />
              {t("reportProblem")}
            </button>
          </div>
        </nav>

        <p className="border-t border-line pt-4 text-xs text-muted-foreground md:col-span-2">
          © {new Date().getFullYear()} PokerLoop · 18+
        </p>
      </div>
      <FeedbackDialog open={bugOpen} onOpenChange={setBugOpen} />
    </footer>
  );
}
