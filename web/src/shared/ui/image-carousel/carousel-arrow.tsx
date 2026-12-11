import { ChevronLeft, ChevronRight } from "lucide-react";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

type CarouselArrowProps = {
  side: "left" | "right";
  label: string;
  onClick: () => void;
};

/** Prev/next over the strip: desktop only, shown on hover or keyboard focus. */
export const CarouselArrow = ({ side, label, onClick }: CarouselArrowProps) => {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        FOCUS_RING,
        "absolute top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-black/70 focus-visible:opacity-100 md:flex",
        side === "left" ? "left-2" : "right-2",
      )}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
};
