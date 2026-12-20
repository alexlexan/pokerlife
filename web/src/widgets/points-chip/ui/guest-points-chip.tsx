"use client";
// web/src/widgets/points-chip/ui/guest-points-chip.tsx — the points chip for a guest: the coin opens the guest popover
// (how to earn / what to spend on), «Забрать +15» goes straight to sign-in.
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { goToSignIn } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import { Coin, SIGNUP_BONUS } from "@/entities/points";
import { CHECKIN, chipClass } from "./chip-styles";
import { PointsPopoverBody } from "./points-popover";
import type { PointsChipProps } from "./points-chip";

export const GuestPointsChip = ({ className, compact = false, popover = true }: PointsChipProps) => {
  const t = useTranslations("shop.popover");
  const [open, setOpen] = useState(false);
  const chipRef = useRef<HTMLDivElement>(null);
  const claimRef = useRef<HTMLButtonElement>(null);
  const label = t("guestChipLabel", { n: SIGNUP_BONUS });

  const claim = (
    <button
      ref={claimRef}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        track("guest_points", { action: "claim", place: popover ? "header" : "menu" });
        goToSignIn();
      }}
      className={cn("h-7 px-2.5", CHECKIN, FOCUS_RING)}
    >
      {compact ? `+${SIGNUP_BONUS}` : t("guestClaim", { n: SIGNUP_BONUS })}
    </button>
  );

  if (!popover) {
    return (
      <div className={chipClass(className)}>
        <span className="flex items-center pr-1.5">
          <Coin />
          <span className="sr-only">{label}</span>
        </span>
        {claim}
      </div>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        // «Забрать +15» sits outside the popover: pressing it must not close an open popover first
        const target = details.event?.target;
        if (!next && details.reason === "outside-press" && target instanceof Node && claimRef.current?.contains(target)) return;
        if (next) track("guest_points", { action: "open", place: "header" });
        setOpen(next);
      }}
    >
      <div ref={chipRef} className={chipClass(className)}>
        <PopoverTrigger
          render={<button type="button" />}
          aria-label={label}
          className={cn("flex cursor-pointer items-center rounded-full pr-1.5", FOCUS_RING)}
        >
          <Coin />
        </PopoverTrigger>
        {claim}
      </div>
      <PopoverContent anchor={chipRef}>
        <PointsPopoverBody guest onNavigate={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
};
