"use client";

import { useLayoutEffect, useRef, type ElementType } from "react";
import { cn } from "@/lib/utils";

interface Props {
  as?: ElementType;
  /** Lines the block asks for on its own; it grows past this only when its container stretches. */
  base: number;
  className?: string;
  children: string;
}

/**
 * Text that fills whatever height its flex parent gives it and is cut on a whole line with "…".
 * The text sits absolutely inside a wrapper, so it never feeds back into the wrapper's size:
 * the wrapper asks for min(base, text lines) and takes extra space from `flex-1`.
 */
export function FitLines({ as: Tag = "p", base, className, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const wrap = box.current;
    const el = text.current;
    if (!wrap || !el) return;

    const fit = () => {
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
      el.style.webkitLineClamp = "unset";
      const total = Math.max(1, Math.round(el.scrollHeight / lh));
      const minHeight = `${Math.min(total, base) * lh}px`;
      if (wrap.style.minHeight !== minHeight) wrap.style.minHeight = minHeight;
      const lines = Math.max(1, Math.floor((wrap.clientHeight + 1) / lh));
      el.style.webkitLineClamp = total > lines ? String(lines) : "unset";
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [base, children]);

  return (
    <div ref={box} className="relative min-h-0 flex-1 overflow-hidden">
      <Tag
        ref={text}
        className={cn("absolute inset-x-0 top-0 overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical]", className)}
      >
        {children}
      </Tag>
    </div>
  );
}
