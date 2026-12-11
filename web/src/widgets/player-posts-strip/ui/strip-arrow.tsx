import { ChevronLeft, ChevronRight } from "lucide-react";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

type StripArrowProps = {
  side: "left" | "right";
  label: string;
  disabled: boolean;
  onClick: () => void;
};

const ICONS = { left: ChevronLeft, right: ChevronRight } as const;

/** Round prev/next beside the strip's title (desktop). */
export const StripArrow = ({ side, label, disabled, onClick }: StripArrowProps) => {
  const Icon = ICONS[side];
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        FOCUS_RING,
        "hidden size-[34px] cursor-pointer place-items-center rounded-full border border-line bg-surface transition-opacity hover:bg-surface-2 disabled:cursor-default disabled:opacity-30 md:grid",
      )}
    >
      <Icon className="size-[18px]" />
    </button>
  );
};
