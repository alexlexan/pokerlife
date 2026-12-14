// The equity calculator screen (Doop «калькулятор эквити» desktop / mobile, Omaha frames). State lives in the query
// string (?g=&h=&b=) and is restored from it; the odds come from the worker (useEquity).
// xl: table | «Шансы» 520px, deck below; md–xl: table (≤600, centred), «Шансы», deck; below md: no table — a board
// strip, the rows and a bottom-sheet deck.
"use client";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { usePathname, useRouter } from "@/i18n/navigation";
import { calcInput, emptyState, reduce, usedCards, type EquityAction, type Slot } from "@/lib/learn/tools/equity-state";
import { GAMES, HOLE } from "@/lib/learn/tools/games";
import { equityFromQuery, equityToQuery } from "@/lib/learn/tools/url";
import { useEquity } from "@/lib/learn/tools/use-equity";
import { useIsDesktop } from "@/shared/lib";
import { cn } from "@/lib/utils";
import { DeckGrid, DeckSheet } from "./deck-picker";
import { EquityBoardStrip } from "./equity-board-strip";
import { EquityOdds } from "./equity-odds";
import { EquityTable } from "./equity-table";

const PANEL = "rounded-2xl border border-line bg-surface";
/** The lead accent needs a clear favourite: top equity ahead of the runner-up by at least 0.05 p.p. */
const LEAD_MARGIN = 0.0005;

/** The favourite's seat, or null when the top two are (nearly) level. */
function favourite(equity: number[], hands: { seat: number }[]): number | null {
  const order = equity.map((e, k) => k).sort((a, b) => equity[b] - equity[a]);
  if (!order.length || (order.length > 1 && equity[order[0]] - equity[order[1]] < LEAD_MARGIN)) return null;
  return hands[order[0]].seat;
}

export const EquityView = () => {
  const t = useTranslations("learn.tools.equity");
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [state, dispatch] = useReducer(reduce, undefined, () => equityFromQuery(new URLSearchParams(searchParams.toString())) ?? emptyState());
  const [sheet, setSheet] = useState(false);
  const isDesktop = useIsDesktop();

  // Query ← state. An untouched empty Hold'em table keeps a bare URL; once the query equals the state, nothing runs.
  const used = useMemo(() => usedCards(state), [state]);
  const query = state.game === "nlh" && used.size === 0 ? "" : equityToQuery(state);
  const current = searchParams.toString();
  useEffect(() => {
    if (query !== current) router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [query, current, pathname, router]);

  const input = useMemo(() => calcInput(state), [state]);
  // only the current input's result: a previous one is never shown (see useEquity)
  const { result, running } = useEquity(input.hint ? null : { game: state.game, hands: input.hands.map((h) => h.cards), board: input.board });
  const rowOfSeat = useMemo(() => new Map(input.hands.map((h, k) => [h.seat, k])), [input]);
  const lead = result ? favourite(result.rows.map((r) => r.equity), input.hands) : null;

  const act = (a: EquityAction) => {
    if (a.type === "clear" || a.type === "random" || a.type === "game") setSheet(false);
    dispatch(a);
  };
  const onSlot = (slot: Slot, filled: boolean) => {
    dispatch(filled ? { type: "remove", slot } : { type: "focus", slot });
    if (!isDesktop) setSheet(true);
  };
  const pick = (code: string) => dispatch({ type: "pick", code });
  const focus = state.focus;
  const pickTitle = !focus
    ? t("deck")
    : focus.seat === "board"
      ? t("pickBoard", { i: focus.i + 1 })
      : t("pickFor", { i: focus.i + 1, n: HOLE[state.game], seat: focus.seat + 1 });

  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(copyTimer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}?${equityToQuery(state)}`);
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard denied: nothing to report, the URL is in the address bar
    }
  };

  const buttons = (
    <>
      <button type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={() => act({ type: "random", rnd: Math.random })}>
        {t("random")}
      </button>
      <button type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={() => act({ type: "clear" })}>
        {t("clear")}
      </button>
    </>
  );

  return (
    <div className="mt-5 md:mt-6">
      <SegmentedTabs value={state.game} onChange={(game) => act({ type: "game", game })} items={GAMES.map((g) => ({ value: g, label: t(`games.${g}`) }))} />

      <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,1fr)_520px]">
        <section aria-label={t("table")} className={cn(PANEL, "p-5 max-md:hidden")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="eyebrow">{state.game === "nlh" ? t("table") : t("tableCards", { n: HOLE[state.game] })}</span>
            <div className="flex gap-2">{buttons}</div>
          </div>
          <EquityTable state={state} result={result} rowOfSeat={rowOfSeat} lead={lead} onSlot={onSlot} />
        </section>

        <div>
          <EquityBoardStrip board={state.board} focus={focus} onSlot={onSlot} className="mb-5 md:hidden" />
          <EquityOdds state={state} input={input} result={result} running={running} rowOfSeat={rowOfSeat} lead={lead} onSlot={onSlot} />
          <div className="mt-4 grid grid-cols-2 gap-2 md:hidden">{buttons}</div>
          <button type="button" className={cn(pill({ tone: "ghost", size: "sm" }), "mt-4 max-md:w-full")} onClick={copy}>
            <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
          </button>
        </div>
      </div>

      <section aria-labelledby="equity-deck" className={cn(PANEL, "mt-6 p-5 max-md:hidden md:p-6")}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="equity-deck" className="eyebrow">
              {t("deck")}
            </h2>
            {focus && <p className="mt-1 text-[15px] font-bold">{pickTitle}</p>}
          </div>
          <span className="text-13 text-muted-foreground">{t("deckHint")}</span>
        </div>
        <DeckGrid used={used} onPick={pick} />
      </section>

      <DeckSheet open={!isDesktop && sheet && !!focus} title={pickTitle} used={used} onPick={pick} onClose={() => setSheet(false)} />
    </div>
  );
};
