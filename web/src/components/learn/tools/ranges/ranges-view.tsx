// The preflop charts screen (Doop «чарты префлопа» desktop / mobile). The spot (stack, situation, hero, opener) and
// the opponent type live in the query string (url.ts); an invalid query or a spot with no chart opens DEFAULT_SPOT,
// which keeps a bare URL. Segments without charts are disabled («скоро»). xl: chart 700px | side column; lg: chart |
// 320px; below lg everything is stacked (the full seat chain also needs lg) and a tapped hand opens in a bottom
// sheet instead of the side panel. Click/tap pins a hand; a mouse hover only previews it.
"use client";
import { useId, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { CHARTS, DEFAULT_SPOT, findChart, spotsWith } from "@/lib/learn/ranges/charts";
import { withHero, withSituation, withStack } from "@/lib/learn/ranges/pick";
import { HANDS, type Hand } from "@/lib/learn/ranges/hands";
import {
  ACTIONS,
  OPPONENTS,
  POSITIONS,
  STACKS,
  hasLayer,
  mixOf,
  totals,
  type Chart,
  type Opponent,
  type Position,
  type Situation,
  type Spot,
  type Stack,
} from "@/lib/learn/ranges/model";
import { RANGE_KEYS, spotFromQuery, spotToQuery, type RangeState } from "@/lib/learn/ranges/url";
import { useQuerySync } from "@/lib/learn/tools/use-query-sync";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/shared/lib";
import { ActionTiles, actionLabel } from "./action-tiles";
import { HandMix } from "./hand-mix";
import { ACT_BG, RangeMatrix } from "./range-matrix";
import { SpotChain } from "./spot-chain";

const DEFAULT_STATE: RangeState = { spot: DEFAULT_SPOT, opp: "default" };
const DEFAULT_QUERY = spotToQuery(DEFAULT_STATE);
/** Situations on the segment; «vs3bet» has no charts yet and is always disabled. */
const SITUATION_ITEMS = ["open", "vsOpen", "vs3bet"] as const;

/** A spot with its chart; an opponent type the chart has no layer for falls back to «default». */
const settle = (spot: Spot, opp: Opponent): RangeState | null => {
  const chart = findChart(spot);
  return chart ? { spot, opp: hasLayer(chart, opp) ? opp : "default" } : null;
};
const isMixed = (chart: Chart, h: Hand, opp: Opponent) => ACTIONS.filter((a) => (mixOf(chart, h, opp)[a] ?? 0) > 0).length > 1;

const SEGMENT = "disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:text-muted-foreground";

export function RangesView() {
  const t = useTranslations("learn.tools.ranges");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const switchId = useId();
  const switchTextId = useId();
  const heroRowId = useId();
  const villainRowId = useId();
  const wide = useMediaQuery("(min-width: 1024px)", true);

  const [state, setState] = useState<RangeState>(() => {
    const q = spotFromQuery(new URLSearchParams(searchParams.toString()));
    return (q && settle(q.spot, q.opp)) ?? DEFAULT_STATE;
  });
  const chart = findChart(state.spot) ?? findChart(DEFAULT_SPOT) ?? CHARTS[0];
  const { spot, opp } = state;
  const [pinned, setPinned] = useState<Hand>(() => HANDS.find((h) => isMixed(chart, h, opp)) ?? "AA");
  const [hovered, setHovered] = useState<Hand | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pin = (h: Hand) => {
    setPinned(h);
    if (!wide) setSheetOpen(true);
  };
  const [simple, setSimple] = useState(false);

  // Query ← state; the default spot has no params of its own.
  const normal = spotToQuery(state);
  useQuerySync(normal === DEFAULT_QUERY ? "" : normal, RANGE_KEYS);

  const go = (next: Spot | null) => next && setState((s) => settle(next, s.opp) ?? s);

  const situationCharts = (sit: string) => (sit === "vs3bet" ? [] : spotsWith({ situation: sit as Situation }));
  const pickSituation = (sit: Situation) => go(withSituation(CHARTS, spot, sit));
  const pickStack = (stack: Stack) => go(withStack(CHARTS, spot, stack));
  /** The spot with this hero (opener kept when possible) or with this opener; null when there is no chart. */
  const heroSpot = (p: Position) => withHero(CHARTS, spot, p);
  const villainSpot = (p: Position): Spot | null => (findChart({ ...spot, villain: p }) ? { ...spot, villain: p } : null);
  /** A click on seat p: in «vs open» an earlier seat becomes the opener; otherwise the seat becomes the hero. */
  const pickSeat = (p: Position): Spot | null =>
    spot.situation === "vsOpen" && POSITIONS.indexOf(p) < POSITIONS.indexOf(spot.hero) ? villainSpot(p) : heroSpot(p);
  // BB never opens; the opener sits before the hero
  // UTG never faces an open, BB never opens: those seats are not choices at all, not «скоро».
  const heroSeats = POSITIONS.filter((p) => (spot.situation === "vsOpen" ? p !== "UTG" : p !== "BB"));
  const villainSeats = POSITIONS.filter((p) => POSITIONS.indexOf(p) < POSITIONS.indexOf(spot.hero));

  const pct = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const tot = useMemo(() => totals(chart, opp, simple), [chart, opp, simple]);
  const legend = ACTIONS.filter((a) => a !== "fold" && tot[a] > 0);
  const opps = OPPONENTS.filter((o) => hasLayer(chart, o));
  const title = spot.villain ? t("chartTitle", { hero: spot.hero, villain: spot.villain }) : t("chartTitleOpen", { hero: spot.hero });
  const labels = useMemo(
    () =>
      new Map(
        HANDS.map((h) => {
          const mix = mixOf(chart, h, opp);
          const parts = ACTIONS.filter((a) => (mix[a] ?? 0) > 0).map((a) => `${actionLabel(t, a, chart)} ${Math.round(mix[a] ?? 0)}%`);
          return [h, `${h}: ${parts.join(", ")}`];
        }),
      ),
    [chart, opp, t],
  );

  return (
    <div className="mt-5 md:mt-6">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:gap-x-6 lg:justify-end">
        <div role="group" aria-label={t("situation.label")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {SITUATION_ITEMS.map((sit) => {
            const off = situationCharts(sit).length === 0;
            return (
              <Chip key={sit} active={spot.situation === sit} disabled={off} className={SEGMENT} onClick={() => sit !== "vs3bet" && pickSituation(sit)}>
                {t(`situation.${sit}`)}
                {off && <span className="text-xs-plus font-normal opacity-80">{t("soon")}</span>}
              </Chip>
            );
          })}
        </div>
        <div role="group" aria-label={t("stackLabel")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {STACKS.map((s) => {
            const off = spotsWith({ situation: spot.situation, stack: s }).length === 0;
            return (
              <Chip key={s} active={spot.stack === s} disabled={off} className={SEGMENT} onClick={() => pickStack(s)}>
                {s}bb
                {off && <span className="text-xs-plus font-normal opacity-80">{t("soon")}</span>}
              </Chip>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 md:mt-5">
        <SeatRow id={heroRowId} label={t("heroLabel")}>
          {heroSeats.map((p) => {
            const off = !heroSpot(p);
            return (
              <Chip key={p} active={spot.hero === p} disabled={off} className={SEGMENT} onClick={() => go(heroSpot(p))}>
                {p}
                {off && <span className="text-xs-plus font-normal opacity-80">{t("soon")}</span>}
              </Chip>
            );
          })}
        </SeatRow>
        {spot.situation === "vsOpen" && (
          <SeatRow id={villainRowId} label={t("villainLabel")}>
            {villainSeats.map((p) => {
              const off = !villainSpot(p);
              return (
                <Chip key={p} active={spot.villain === p} disabled={off} className={SEGMENT} onClick={() => go(villainSpot(p))}>
                  {p}
                  {off && <span className="text-xs-plus font-normal opacity-80">{t("soon")}</span>}
                </Chip>
              );
            })}
          </SeatRow>
        )}
      </div>

      <div className="mt-4 md:mt-5">
        <SpotChain spot={spot} pick={pickSeat} onPick={go} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start xl:grid-cols-[700px_minmax(0,1fr)]">
        <section aria-label={title} className="md:rounded-2xl md:border md:border-line md:bg-surface md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl tracking-[-0.02em] md:text-2xl">{title}</h2>
              <p className="mt-1 text-13 text-muted-foreground">
                {t("plays", { pct: `${pct.format(100 - (tot.fold / 1326) * 100)}%` })}
                <span className="max-md:hidden"> · {t("hover")}</span>
              </p>
              {chart.calcStack != null && <p className="mt-0.5 text-xs text-muted-foreground">{t("calcStack", { n: chart.calcStack })}</p>}
            </div>
            {opps.length > 1 && (
              <div role="group" aria-label={t("opponent.label")} className="no-scrollbar flex gap-2 overflow-x-auto">
                {opps.map((o) => (
                  <Chip key={o} active={opp === o} onClick={() => setState((s) => ({ ...s, opp: o }))}>
                    {t(`opponent.${o}`)}
                  </Chip>
                ))}
              </div>
            )}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-13 text-muted-foreground">
            {legend.map((a) => (
              <li key={a} className="flex items-center gap-1.5">
                <span aria-hidden className={cn("size-3 rounded-[3px]", ACT_BG[a])} />
                {actionLabel(t, a, chart)}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded-[3px] border border-line bg-act-fold" />
              {actionLabel(t, "fold", chart)}
            </li>
          </ul>
          <div className="mt-3">
            <RangeMatrix
              chart={chart}
              opp={opp}
              simple={simple}
              pinned={pinned}
              hovered={hovered}
              onPin={pin}
              onHover={setHovered}
              label={(h) => labels.get(h) ?? h}
              title={title}
            />
          </div>
          {(chart.source === "spr" || chart.source === "gto") && (
            <a
              href={t(`sources.${chart.source}.url`)}
              target="_blank"
              rel="noopener"
              className={cn("mt-2.5 inline-block rounded-sm text-xs text-muted-foreground hover:text-ink", FOCUS_RING)}
            >
              {t(chart.amateur ? `sources.${chart.source}.amateur` : `sources.${chart.source}.label`)}
            </a>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section aria-label={t("whole")} className="rounded-2xl border border-line bg-surface p-4 md:p-[18px]">
            <h2 className="mb-3 text-13 font-semibold text-muted-foreground">{t("whole")}</h2>
            <ActionTiles chart={chart} tot={tot} />
          </section>
          <HandMix chart={chart} opp={opp} hand={hovered ?? pinned} className="hidden lg:block" />
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4 md:p-[18px]">
            <div>
              <div id={switchId} className="text-[14.5px] font-semibold">
                {t("mainOnly")}
              </div>
              <p id={switchTextId} className="mt-0.5 text-13 leading-snug text-muted-foreground">{t("mainOnlyText")}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={simple}
              aria-labelledby={switchId}
              aria-describedby={switchTextId}
              onClick={() => setSimple((v) => !v)}
              className={cn(
                "relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
                simple ? "border-transparent bg-brand" : "border-ink/12 bg-ink/6",
                FOCUS_RING,
              )}
            >
              <span
                aria-hidden
                className={cn("absolute size-[18px] rounded-full transition-[left,background-color]", simple ? "left-[19px] bg-ground" : "left-[2px] bg-muted-foreground/60")}
              />
            </button>
          </div>
        </div>
      </div>
      {!wide && (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="gap-0 rounded-t-[20px] px-4 pt-2.5 pb-6">
            <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-ink/20" />
            <SheetTitle className="sr-only">{pinned}</SheetTitle>
            <HandMix chart={chart} opp={opp} hand={pinned} className="mt-8 border-0 bg-transparent p-0" />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

/** A labelled row of seat chips; below md the label sits above and the chips scroll sideways. */
function SeatRow({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-3">
      <span id={id} className="shrink-0 text-13 text-muted-foreground md:w-[110px]">
        {label}
      </span>
      <div role="group" aria-labelledby={id} className="no-scrollbar -mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {children}
      </div>
    </div>
  );
}
