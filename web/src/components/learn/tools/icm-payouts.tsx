// «Выплаты»: nine places with an amount input each and the prize pool. xl: a column beside the stacks table; md–xl:
// three columns above it; mobile (Doop ICM mobile): a 3×3 grid of read-only tiles, «Изменить» turns them into
// inputs. Past the player count the amount is dimmed and struck through («ignored»); a payout above the place over it
// is flagged («rising»).
// Pasting a list into any place spreads it down from that place.
"use client";
import { useState, type ClipboardEvent } from "react";
import { useTranslations } from "next-intl";
import { MAX_PLAYERS, splitPaste } from "@/lib/learn/tools/icm-state";
import { useMoney } from "@/lib/learn/tools/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { AmountInput } from "./icm-inputs";

export type IcmPayoutsProps = {
  payouts: string[];
  pool: number;
  ignored: number[];
  rising: number[];
  onChange: (payouts: string[]) => void;
  className?: string;
};

const PLACES = Array.from({ length: MAX_PLAYERS }, (_, k) => k);

/** Nine slots, trailing empties dropped (at least one kept) — the URL stays short. */
const tidy = (list: string[]) => {
  const out = [...list];
  while (out.length > 1 && !out[out.length - 1].trim()) out.pop();
  return out;
};

export const IcmPayouts = ({ payouts, pool, ignored, rising, onChange, className }: IcmPayoutsProps) => {
  const t = useTranslations("learn.tools.icm");
  const { money, amount } = useMoney();
  const [editing, setEditing] = useState(false);
  const slots = PLACES.map((k) => payouts[k] ?? "");

  const set = (k: number, text: string) => onChange(tidy(slots.map((v, i) => (i === k ? text : v))));
  const paste = (k: number) => (e: ClipboardEvent<HTMLInputElement>) => {
    const nums = splitPaste(e.clipboardData.getData("text"));
    if (nums.length < 2) return;
    e.preventDefault();
    const next = [...slots];
    nums.slice(0, MAX_PLAYERS - k).forEach((n, j) => (next[k + j] = amount(n)));
    onChange(tidy(next));
  };

  return (
    <section aria-labelledby="icm-payouts" className={cn("rounded-2xl border border-line bg-surface p-4 md:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="icm-payouts" className="eyebrow">
            {t("payouts")}
          </h2>
          <p className="mt-1 font-display text-[22px] tracking-[-0.02em] tabular-nums md:hidden">
            {money(pool)}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={editing}
          aria-controls="icm-payout-list"
          onClick={() => setEditing((v) => !v)}
          className={cn("min-h-8 cursor-pointer rounded px-1 text-sm font-semibold text-brand-text md:hidden", FOCUS_RING)}
        >
          {editing ? t("done") : t("edit")}
        </button>
      </div>

      <ul id="icm-payout-list" className="mt-3 grid grid-cols-3 gap-1.5 md:mt-4 md:gap-x-6 md:gap-y-2 xl:grid-cols-1">
        {PLACES.map((k) => {
          const off = ignored.includes(k);
          const up = rising.includes(k);
          const note = `icm-payout-note-${k}`;
          return (
            <li
              key={k}
              className={cn(
                "flex min-w-0 flex-col gap-0.5 max-md:rounded-lg max-md:border max-md:border-line max-md:bg-surface-2/60 max-md:px-2.5 max-md:py-1.5",
                "md:grid md:grid-cols-[72px_minmax(0,1fr)] md:items-center md:gap-x-3",
              )}
            >
              <span className="truncate text-[11.5px] text-muted-foreground md:text-13">{t("place", { n: k + 1 })}</span>
              <span className={cn("truncate text-sm tabular-nums md:hidden", editing && "hidden", (!slots[k] || off) && "text-muted-foreground", off && "line-through")}>
                {slots[k] || "—"}
              </span>
              <AmountInput
                value={slots[k]}
                onChange={(text) => set(k, text)}
                onPaste={paste(k)}
                label={t("payoutLabel", { n: k + 1 })}
                describedBy={off || up ? note : undefined}
                className={cn(!editing && "max-md:hidden", "max-md:h-8 max-md:px-2", off && "text-muted-foreground line-through", up && "border-live-text/60")}
              />
              {(off || up) && (
                <span id={note} className={cn("text-[11px] leading-tight md:col-start-2", up ? "text-live-text" : "text-muted-foreground", off && "max-md:sr-only")}>
                  {up ? t("rising") : t("ignored")}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-4 max-md:hidden">
        <span className="text-13 text-muted-foreground">{t("pool")}</span>
        <b className="font-display text-[22px] tracking-[-0.02em] tabular-nums">
          {money(pool)}
        </b>
      </div>
      <p className={cn("mt-3 text-xs leading-relaxed text-muted-foreground", !editing && "max-md:hidden")}>{t("pasteHint")}</p>
    </section>
  );
};
