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

export const EquityView = () => {
  const t = useTranslations("learn.tools.equity");
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [state, dispatch] = useReducer(reduce, undefined, () => equityFromQuery(new URLSearchParams(searchParams.toString())) ?? emptyState());
  const [sheet, setSheet] = useState(false);
  const isDesktop = useIsDesktop();

  // Query ← state. An untouched empty Hold'em table keeps a bare URL; once the query equals the state, nothing runs.
  const query = state.game === "nlh" && usedCards(state).size === 0 ? "" : equityToQuery(state);
  const current = searchParams.toString();
  useEffect(() => {
    if (query !== current) router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [query, current, pathname, router]);

  const input = useMemo(() => calcInput(state), [state]);
  const { result } = useEquity(input.hint ? null : { game: state.game, hands: input.hands.map((h) => h.cards), board: input.board });
  // a stale result of a job with another hand count would misalign the rows
  const shown = result && !input.hint && result.rows.length === input.hands.length ? result : null;
  const rowOfSeat = useMemo(() => new Map(input.hands.map((h, k) => [h.seat, k])), [input]);
  let lead: number | null = null;
  if (shown)
    for (let k = 0, best = -1; k < input.hands.length; k++)
      if (shown.rows[k].equity > best) [best, lead] = [shown.rows[k].equity, input.hands[k].seat];

  const act = (a: EquityAction) => {
    if (a.type === "clear" || a.type === "random" || a.type === "game") setSheet(false);
    dispatch(a);
  };
  const onSlot = (slot: Slot, filled: boolean) => {
    dispatch(filled ? { type: "remove", slot } : { type: "focus", slot });
    setSheet(true);
  };
  const pick = (code: string) => dispatch({ type: "pick", code });
  const used = usedCards(state);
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
      await navigator.clipboard.writeText(location.href);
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
          <EquityTable state={state} result={shown} rowOfSeat={rowOfSeat} lead={lead} onSlot={onSlot} />
        </section>

        <div>
          <EquityBoardStrip board={state.board} focus={focus} onSlot={onSlot} className="mb-5 md:hidden" />
          <EquityOdds state={state} input={input} result={shown} rowOfSeat={rowOfSeat} lead={lead} onSlot={onSlot} />
          <div className="mt-4 grid grid-cols-2 gap-2 md:hidden">{buttons}</div>
          <button type="button" className={cn(pill({ tone: "ghost", size: "sm" }), "mt-4 max-md:w-full")} onClick={copy}>
            {copied ? t("copied") : t("copy")}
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
