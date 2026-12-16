// Small pieces shared by the ICM rows and the payouts panel: an amount input that tidies itself on blur
// («182400» → «182 400»), the remove-player button and the money colours.
"use client";
import type { ClipboardEvent } from "react";
import { useTranslations } from "next-intl";
import { parseAmount } from "@/lib/learn/tools/icm-state";
import { useMoney } from "@/lib/learn/tools/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Minus amounts: a muted red, ≥ 4.5:1 in both themes (#b3261e on white 6.5:1, #f07575 on the night surface 6.6:1). */
export const LOSS = "text-[#b3261e] dark:text-[#f07575]";
export const diffTone = (x: number) => (Math.round(x) > 0 ? "text-brand-text" : Math.round(x) < 0 ? LOSS : "text-muted-foreground");

export const INPUT =
  "h-9 w-full min-w-0 rounded-lg border border-line bg-surface-2 px-3 text-sm tabular-nums transition-colors placeholder:text-muted-foreground/70 hover:border-ink/20 focus-visible:border-brand/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30";

export type AmountInputProps = {
  id?: string;
  value: string;
  onChange: (text: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
  describedBy?: string;
  onPaste?: (e: ClipboardEvent<HTMLInputElement>) => void;
};

export const AmountInput = ({ id, value, onChange, label, placeholder, className, describedBy, onPaste }: AmountInputProps) => {
  const { amount } = useMoney();
  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value}
      placeholder={placeholder}
      aria-label={label}
      aria-describedby={describedBy}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => {
        const n = parseAmount(value);
        if (n !== null && amount(n) !== value) onChange(amount(n));
      }}
      onPaste={onPaste}
      className={cn(INPUT, className)}
    />
  );
};

export type RemoveButtonProps = { n: number; onClick: () => void; disabled?: boolean; className?: string };

/** «×» for a player row; in the desktop table it shows on row hover or keyboard focus (the row is a `group`).
 *  Disabled (not hidden) at two players, so the row layout never jumps. */
export const RemoveButton = ({ n, onClick, disabled, className }: RemoveButtonProps) => {
  const t = useTranslations("learn.tools.icm");
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`${t("remove")} ${n}`}
      className={cn(
        "grid size-7 cursor-pointer place-items-center rounded-full text-lg leading-none text-muted-foreground transition hover:bg-surface-2 hover:text-foreground disabled:cursor-default disabled:text-muted-foreground/35 disabled:hover:bg-transparent",
        FOCUS_RING,
        className,
      )}
    >
      <span aria-hidden>×</span>
    </button>
  );
};

export type PlaceBadgeProps = { n: number; lead?: boolean };

export const PlaceBadge = ({ n, lead }: PlaceBadgeProps) => (
  <span
    className={cn(
      "grid size-6 flex-none place-items-center rounded-full text-[11.5px] font-bold",
      lead ? "bg-brand-solid text-brand-foreground" : "bg-surface-2 text-muted-foreground",
    )}
  >
    {n}
  </span>
);
