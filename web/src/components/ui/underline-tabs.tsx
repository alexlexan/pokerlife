"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { FOCUS_RING } from "@/lib/ui";

export interface UnderlineTab<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** DOM ids pairing a tab with its panel (`aria-controls` / `aria-labelledby`). */
export const tabId = (value: string) => `tab-${value}`;
export const panelId = (value: string) => `panel-${value}`;

/**
 * Instagram-style profile tabs: label + count, accent underline on the active one.
 * WAI-ARIA tabs pattern: roving tabIndex (only the active tab is in the Tab order), Left/Right move
 * to the previous/next tab (wrapping), Home/End to the first/last; moving activates (automatic activation).
 */
export function UnderlineTabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: UnderlineTab<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const refs = useRef(new Map<T, HTMLButtonElement>());

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = items.findIndex((it) => it.value === value);
    const last = items.length - 1;
    const to =
      e.key === "ArrowRight" ? (i >= last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i <= 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : -1;
    if (to < 0) return;
    e.preventDefault();
    const next = items[to].value;
    onChange(next);
    refs.current.get(next)?.focus();
  };

  return (
    <div
      role="tablist"
      onKeyDown={onKeyDown}
      className={cn("flex justify-around border-b border-line md:justify-center md:gap-14", className)}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              if (el) refs.current.set(item.value, el);
              else refs.current.delete(item.value);
            }}
            type="button"
            role="tab"
            id={tabId(item.value)}
            aria-controls={panelId(item.value)}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={cn(
              "-mb-px inline-flex h-11 cursor-pointer items-center gap-2 border-b-2 px-1 text-13 font-semibold tracking-[0.02em] transition-colors md:h-[52px] md:text-sm",
              FOCUS_RING,
              active ? "border-brand text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <b className={cn("text-xs font-semibold", active ? "text-brand" : "text-muted-foreground")}>{item.count}</b>
            )}
          </button>
        );
      })}
    </div>
  );
}
