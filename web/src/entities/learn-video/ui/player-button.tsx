import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** White ring: the player is dark in both themes. */
export const PLAYER_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white";

type PlayerButtonProps = ComponentProps<"button"> & { label: string };

/** A 44px icon button over the video. */
export const PlayerButton = ({ label, className, ...props }: PlayerButtonProps) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={cn("grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-white hover:bg-white/15 [&_svg]:size-6", PLAYER_RING, className)}
    {...props}
  />
);

type StepIconProps = { back?: boolean };

/** A circular arrow with "10" inside. */
export const StepIcon = ({ back = false }: StepIconProps) => (
  <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="size-7!">
    <g transform={back ? undefined : "matrix(-1 0 0 1 28 0)"}>
      <path d="M8 7.5A9.5 9.5 0 1 1 4.5 15" />
      <path d="M8.5 3v5h5" />
    </g>
    <text x="14" y="18.6" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor" stroke="none">10</text>
  </svg>
);
