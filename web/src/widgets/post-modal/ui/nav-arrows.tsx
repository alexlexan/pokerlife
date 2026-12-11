import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Side = "left" | "right";

const ICONS = { left: ChevronLeft, right: ChevronRight } as const;

type OverlayArrowProps = {
  side: Side;
  label: string;
  onClick: () => void;
};

/** Round white prev/next on the desktop overlay, beside the post. */
export const OverlayArrow = ({ side, label, onClick }: OverlayArrowProps) => {
  const Icon = ICONS[side];
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation(); // the backdrop behind it closes the modal
        onClick();
      }}
      aria-label={label}
      className={cn(
        "absolute top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/90 text-black shadow-lg transition-colors hover:bg-white",
        side === "left" ? "left-8" : "right-8",
      )}
    >
      <Icon className="size-5" />
    </button>
  );
};

type HeaderArrowProps = {
  side: Side;
  label: string;
  /** Undefined = no post that way: the arrow shows disabled. */
  onClick?: () => void;
};

/** Small prev/next in the mobile sheet's top bar. */
export const HeaderArrow = ({ side, label, onClick }: HeaderArrowProps) => {
  const Icon = ICONS[side];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={label}
      className="grid size-10 cursor-pointer place-items-center disabled:cursor-default disabled:opacity-30"
    >
      <Icon className="size-5" />
    </button>
  );
};
