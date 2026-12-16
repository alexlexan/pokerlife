// «Стоимость стеков»: the players with their ICM. md+: a real table (IcmRow) with a «Итого» footer; mobile: a list of
// IcmRowCompact. 2–9 rows: «+ Игрок» stops at 9 (with the «максимум 9» hint), a row can be removed while 3+ are left;
// after a removal focus goes to the previous row's stack (or «+ Игрок» when the first row went).
// Fewer than two stacks → no numbers, the needPlayers hint instead.
"use client";
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { MAX_PLAYERS, type IcmPlayer, type IcmRowView, type IcmView } from "@/lib/learn/tools/icm-state";
import { useMoney, usePct } from "@/lib/learn/tools/format";
import { cn } from "@/lib/utils";
import { IcmRow, IcmRowCompact } from "./icm-row";

export type IcmStacksProps = {
  players: IcmPlayer[];
  view: IcmView;
  onChange: (players: IcmPlayer[]) => void;
  onClear: () => void;
  className?: string;
};

const TH = "pb-2.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase";

export const IcmStacks = ({ players, view, onChange, onClear, className }: IcmStacksProps) => {
  const t = useTranslations("learn.tools.icm");
  const pct = usePct();
  const { money, amount } = useMoney();
  const ok = "rows" in view ? view : null;
  const byIndex = new Map<number, IcmRowView>(ok?.rows.map((r) => [r.index, r]) ?? []);
  const lead = ok ? ok.rows[ok.leader].index : -1;
  const full = players.length >= MAX_PLAYERS;

  const set = (i: number, patch: Partial<IcmPlayer>) => onChange(players.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  // the table (md+) and the list (mobile) both exist; focus whichever is shown
  const refocus = useRef<number | null>(null);
  useEffect(() => {
    const i = refocus.current;
    if (i === null) return;
    refocus.current = null;
    const ids = i < 0 ? ["icm-add", "icm-add-m"] : [`icm-stack-${i}`, `icm-stack-m-${i}`];
    const el = ids.map((id) => document.getElementById(id)).find((x) => x && x.offsetParent !== null);
    el?.focus();
  });
  const remove = (i: number) => {
    refocus.current = i - 1;
    onChange(players.filter((_, k) => k !== i));
  };
  const add = () => onChange([...players, { name: "", stack: "" }]);
  const rowProps = (p: IcmPlayer, i: number) => ({
    index: i,
    player: p,
    row: byIndex.get(i),
    lead: i === lead,
    canRemove: players.length > 2,
    onChange: (patch: Partial<IcmPlayer>) => set(i, patch),
    onRemove: () => remove(i),
  });

  const addButton = (
    <button id="icm-add" type="button" onClick={add} disabled={full} aria-describedby={full ? "icm-max" : undefined} className={pill({ tone: "ghost", size: "sm" })}>
      {t("addPlayer")}
    </button>
  );

  return (
    <section aria-labelledby="icm-stacks" className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3 md:items-start">
        <div>
          <h2 id="icm-stacks" className="font-display text-[21px] tracking-[-0.02em] md:text-[22px]">
            {t("stacks")}
          </h2>
          {ok && <p className="mt-0.5 text-xs text-muted-foreground tabular-nums max-md:hidden">{t("chips", { n: ok.chips })}</p>}
        </div>
        <span className="text-xs text-muted-foreground md:hidden">{t("legend")}</span>
        <div className="flex items-center gap-2 max-md:hidden">
          {full && (
            <span id="icm-max" className="text-xs text-muted-foreground">
              {t("maxPlayers")}
            </span>
          )}
          {addButton}
          <button type="button" onClick={onClear} className={pill({ tone: "ghost", size: "sm" })}>
            {t("clear")}
          </button>
        </div>
      </div>

      <table aria-labelledby="icm-stacks" className="mt-4 w-full table-fixed border-collapse max-md:hidden">
        <colgroup>
          <col className="w-11" />
          <col />
          <col className="w-[162px]" />
          <col className="w-[72px]" />
          <col className="w-[120px]" />
          <col className="w-[104px]" />
          <col className="w-9" />
        </colgroup>
        <thead>
          <tr className="text-left">
            <th scope="col" className={cn(TH, "pl-3")}>#</th>
            <th scope="col" className={TH}>{t("cols.player")}</th>
            <th scope="col" className={TH}>{t("cols.stack")}</th>
            <th scope="col" className={cn(TH, "pr-3 text-right")}>{t("cols.share")}</th>
            <th scope="col" className={cn(TH, "pr-3 text-right")}>{t("cols.icm")}</th>
            <th scope="col" className={cn(TH, "text-right")}>{t("cols.diff")}</th>
            <th scope="col"><span className="sr-only">{t("remove")}</span></th>
          </tr>
        </thead>
        <tbody>
          {players.map((p, i) => (
            <IcmRow key={i} {...rowProps(p, i)} idPrefix="icm-stack" />
          ))}
        </tbody>
        {ok && (
          <tfoot>
            <tr className="h-12 border-t border-line text-13 text-muted-foreground tabular-nums">
              <td />
              <th scope="row" className="text-left font-normal">{t("total")}</th>
              <td className="pl-3">{amount(ok.chips)}</td>
              <td className="pr-3 text-right">{pct(1)}</td>
              <td className="pr-3 text-right font-semibold text-foreground">{money(ok.pool)}</td>
              <td className="text-right">{money(0)}</td>
              <td />
            </tr>
          </tfoot>
        )}
      </table>

      <ul className="mt-3 overflow-hidden rounded-2xl border border-line bg-surface md:hidden">
        {players.map((p, i) => (
          <IcmRowCompact key={i} {...rowProps(p, i)} idPrefix="icm-stack-m" />
        ))}
        <li className="border-t border-line">
          <button
            id="icm-add-m"
            type="button"
            onClick={add}
            disabled={full}
            className="flex min-h-12 w-full cursor-pointer items-center justify-center text-sm font-semibold text-muted-foreground disabled:cursor-default"
          >
            {t("addPlayer")}
            {full && ` · ${t("maxPlayers")}`}
          </button>
        </li>
      </ul>

      <p aria-live="polite" className={cn("text-sm text-muted-foreground", !ok && "mt-4")}>
        {!ok && t("needPlayers")}
      </p>
    </section>
  );
};
