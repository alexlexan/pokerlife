"use client";

import { cn } from "@/lib/utils";
import { FOCUS_RING } from "@/lib/ui";

export interface UnderlineTab<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** Instagram-style profile tabs: label + count, accent underline on the active one. */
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
  return (
    <div role="tablist" className={cn("flex justify-around border-b border-line md:justify-center md:gap-14", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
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
