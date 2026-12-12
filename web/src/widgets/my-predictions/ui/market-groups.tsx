"use client";

import { useFormatter, useTranslations } from "next-intl";
import { MarketCard } from "@/components/predictions/market-card";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import type { Market, MyStake } from "@/types/api";

type GroupProps = { title: string; aside?: React.ReactNode; markets: Market[]; stakes: MyStake[] };

const Group = ({ title, aside, markets, stakes }: GroupProps) => (
  <section>
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="min-w-0 break-words font-display text-xl font-bold">{title}</h2>
      {aside}
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      {markets.map((m) => (
        <MarketCard key={m.slug} market={m} mine={stakes.filter((s) => s.market.slug === m.slug)} limit={2} />
      ))}
    </div>
  </section>
);

type MarketGroupsProps = { active: Market[]; settled: Market[]; stakes: MyStake[]; profit: number };

export const MarketGroups = ({ active, settled, stakes, profit }: MarketGroupsProps) => {
  const t = useTranslations("me.predictions");
  const format = useFormatter();
  if (active.length === 0 && settled.length === 0) {
    return (
      <p className="text-muted-foreground">
        {t("empty")}{" "}
        <Link href="/predictions" className="font-semibold text-brand">
          {t("toMarkets")}
        </Link>
      </p>
    );
  }
  const points = `${profit >= 0 ? "+" : "−"}${formatNumber(format, Math.abs(profit))}`;
  return (
    <div className="flex flex-col gap-10">
      {active.length > 0 && (
        <Group
          title={t("active")}
          markets={active}
          stakes={stakes}
          aside={
            <Link href="/predictions" className="shrink-0 text-sm font-semibold text-brand">
              {t("allMarkets")}
            </Link>
          }
        />
      )}
      {settled.length > 0 && (
        <Group
          title={t("settled")}
          markets={settled}
          stakes={stakes}
          aside={<span className="shrink-0 text-sm text-muted-foreground">{t("profit", { points })}</span>}
        />
      )}
    </div>
  );
};
