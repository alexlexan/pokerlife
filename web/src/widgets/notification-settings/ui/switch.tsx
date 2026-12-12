import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

type SwitchProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name (the row's visible title). */
  label: string;
  disabled?: boolean;
  className?: string;
};

/** Pink when on, grey when off: a real switch button for every toggle of the card. */
export const Switch = ({ checked, onChange, label, disabled, className }: SwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn(
      "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50",
      checked ? "border-transparent bg-brand" : "border-ink/12 bg-ink/6",
      FOCUS_RING,
      className,
    )}
  >
    <span
      aria-hidden
      className={cn(
        "absolute size-[18px] rounded-full transition-[left,background-color]",
        checked ? "left-[19px] bg-ground" : "left-[2px] bg-muted-foreground/60",
      )}
    />
  </button>
);
