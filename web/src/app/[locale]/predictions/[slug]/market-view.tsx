"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { useSession } from "next-auth/react";
import { goToSignIn } from "@/shared/api";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { OutcomeRow, type OutcomeState } from "@/components/predictions/outcome-row";
import { StakePanel } from "@/components/predictions/stake-panel";
import { useMarketMeta } from "@/components/predictions/use-market-meta";
import { pill } from "@/components/ui/pill";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tile } from "@/components/ui/tile";
import { useIsDesktop } from "@/shared/lib";
import { useMyStakes } from "@/hooks/use-points";
import { formatNumber } from "@/lib/format";
import { marketQuestion, marketRules } from "@/lib/markets";
import { marketQuery } from "@/lib/queries";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { MarketRecent } from "./market-recent";
import { Coin } from "@/entities/points";

/**
 * A market: question, every outcome (pick one to stake on), latest predictions, rules. The stake panel sits in a
 * sticky sidebar from md up; on phones a bottom bar opens it in a sheet.
 */
export function MarketView({ slug }: { slug: string }) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const locale = useLocale();
  const { data: m } = useQuery(marketQuery(slug));
  const { data: mine } = useMyStakes(slug);
  const desktop = useIsDesktop();
  const { status: auth } = useSession();
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const meta = useMarketMeta(m ?? { status: "OPEN", closesAt: new Date(0).toISOString(), festival: null });
  if (!m) return null;

  const open = meta.open;
  const staked = new Map<string, number>();
  for (const s of mine?.stakes ?? []) staked.set(s.outcome.id, (staked.get(s.outcome.id) ?? 0) + s.amount);
  const stateOf = (id: string): OutcomeState =>
    m.status === "RESOLVED" ? (id === m.winnerId ? "won" : "lost") : id === picked ? "selected" : "default";
  const pick = (id: string) => {
    setPicked(id);
    if (!desktop && auth === "authenticated") setSheet(true);
  };
  const rules = marketRules(m, locale);

  return (
    <div className={cn(PAGE, "pb-32 pt-4 md:pb-16 md:pt-7")}>
      <Link href="/predictions" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
        <ChevronLeft className="size-4" />
        {t("title")}
      </Link>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-13 font-semibold">
        {meta.series && (
          <span className="rounded-full bg-brand/15 px-2.5 py-1 text-xs-plus uppercase tracking-[0.06em] text-brand">{meta.series}</span>
        )}
        {meta.seriesFull && <span className="truncate text-muted-foreground">{meta.seriesFull}</span>}
      </div>
      <h1 className="mt-3 max-w-[820px] text-[28px] leading-[1.05] md:text-[44px]">{marketQuestion(m, locale)}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-13 text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Coin />
          <span className="num text-base text-foreground">{t("pool", { points: formatNumber(format, m.pool) })}</span>
        </span>
        <span>{t("predictionsCount", { count: m.predictions })}</span>
        <span className={cn(meta.closed && "text-live", open && "text-foreground")}>{meta.status}</span>
      </div>

      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-6 md:grid-cols-[minmax(0,1fr)_320px] lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="flex min-w-0 flex-col gap-4">
          <Tile className="flex flex-col gap-2 p-4 md:p-5">
            {m.outcomes.map((o) => (
              <OutcomeRow key={o.id} outcome={o} locale={locale} state={stateOf(o.id)} stake={staked.get(o.id)} onSelect={open ? () => pick(o.id) : undefined} />
            ))}
          </Tile>
          <MarketRecent market={m} />
        </section>
        <aside className="flex min-w-0 flex-col gap-4 md:sticky md:top-24">
          <Tile className="hidden p-5 md:block">
            <StakePanel market={m} outcomeId={picked} />
          </Tile>
          {rules && (
            <Tile className="p-5">
              <span className="eyebrow">{t("rules")}</span>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed">{rules}</p>
            </Tile>
          )}
        </aside>
      </div>

      {open && auth !== "loading" && (
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-40 px-4 pb-3 md:hidden">
          <button type="button" className={cn(pill({ tone: "solid", size: "md" }), "h-12 w-full shadow-lg")} onClick={() => (auth === "authenticated" ? setSheet(true) : goToSignIn())}>
            {auth === "authenticated" ? t("place", { points: "" }).trim() : t("signIn")}
          </button>
        </div>
      )}
      {open && !desktop && auth === "authenticated" && (
        <Sheet open={sheet} onOpenChange={setSheet}>
          <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto rounded-t-tile p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <SheetTitle className="sr-only">{marketQuestion(m, locale)}</SheetTitle>
            {/* opened from the bottom bar before picking: pick here */}
            {!picked && (
              <div className="flex flex-col gap-2 pt-6">
                {m.outcomes.map((o) => (
                  <OutcomeRow key={o.id} outcome={o} locale={locale} stake={staked.get(o.id)} onSelect={() => setPicked(o.id)} />
                ))}
              </div>
            )}
            <StakePanel market={m} outcomeId={picked} onPlaced={() => setSheet(false)} />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
