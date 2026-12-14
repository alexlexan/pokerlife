"use client";

// The table is sized from the measured answer bar: it shrinks with the window height so the bar never covers a seat,
// in the question and in the reveal (both panels are measured, the taller one counts, so nothing jumps).
import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** The narrowest table: below it the side seats would touch the top one. */
const TABLE_MIN = 260;

/**
 * Width for the table so that it, its seats and the stuck bar all fit the screen at the top of the page, and the
 * bar's height as `scroll-padding-bottom`, so keyboard focus never lands under it. Measured, not guessed: the bar's
 * two panels (the taller counts), its offset above the phone tab bar, the table's own top and margins.
 */
export function useTableFit() {
  const wrap = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  const fit = useCallback(() => {
    const w = wrap.current, b = bar.current;
    const table = w?.firstElementChild as HTMLElement | null;
    if (!w || !b || !table) return;
    const panels = [...b.children].map((c) => (c as HTMLElement).offsetHeight);
    const barH = Math.max(...panels) + b.offsetHeight - b.clientHeight; // + the border
    const barBottom = parseFloat(getComputedStyle(b).bottom) || 0;
    const cs = getComputedStyle(table);
    const top = w.getBoundingClientRect().top + window.scrollY;
    const room = window.innerHeight - top - parseFloat(cs.marginTop) - parseFloat(cs.marginBottom) - barH - barBottom - 8;
    setWidth(Math.max(TABLE_MIN, Math.floor(room * 2)));
    document.documentElement.style.scrollPaddingBottom = `${barH + barBottom + 8}px`;
  }, []);
  useLayoutEffect(() => {
    fit();
    const ro = new ResizeObserver(fit);
    if (bar.current) for (const c of bar.current.children) ro.observe(c);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
      document.documentElement.style.scrollPaddingBottom = "";
    };
  }, [fit]);
  return { wrapRef: wrap, barRef: bar, width };
}
