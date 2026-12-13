"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "@/lib/utils";

/** Card under its trigger on the base-ui Popover (same family as ./dialog). Controlled via `open` / `onOpenChange`. */
function Popover(props: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverContent({
  className,
  children,
  side = "bottom",
  align = "end",
  sideOffset = 10,
  anchor,
  ...props
}: PopoverPrimitive.Popup.Props & Pick<PopoverPrimitive.Positioner.Props, "side" | "align" | "sideOffset" | "anchor">) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner side={side} align={align} sideOffset={sideOffset} anchor={anchor}
        collisionPadding={8}
        // Always under the trigger: a tall card scrolls instead of jumping beside the chip when it doesn't fit below
        collisionAvoidance={{ side: "none", align: "shift", fallbackAxisSide: "none" }}
        className="z-[60]"
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "max-h-(--available-height) w-[360px] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-tile border border-ink/9 bg-surface p-5 text-foreground shadow-2xl outline-none transition duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0",
            className,
          )}
          {...props}
        >
          {children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

/** Names the popup (aria-labelledby); renders an <h2>. */
function PopoverTitle(props: PopoverPrimitive.Title.Props) {
  return <PopoverPrimitive.Title data-slot="popover-title" {...props} />;
}

export { Popover, PopoverTrigger, PopoverContent, PopoverTitle };
