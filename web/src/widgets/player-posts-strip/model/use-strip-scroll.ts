"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** Load the next page when the strip is scrolled this close to its end. */
const NEAR_END_PX = 600;
/** Within this many px of an edge counts as at the edge. */
const EDGE_PX = 8;

/**
 * A horizontal strip: whether it is at its start / end (for the arrows), `page(±1)` to scroll by most of its width,
 * and `onNearEnd` when the end comes close. Edges are measured before any scroll too, and again on resize or when
 * `count` changes (the cards may all fit).
 */
export const useStripScroll = (count: number, onNearEnd: () => void) => {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollWidth - el.clientWidth - el.scrollLeft;
    setEdges({ start: el.scrollLeft < EDGE_PX, end: left < EDGE_PX });
    if (left < NEAR_END_PX) onNearEnd();
  }, [onNearEnd]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    onScroll();
    const ro = new ResizeObserver(onScroll);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onScroll, count]);

  const page = useCallback((dir: 1 | -1) => {
    const el = ref.current;
    el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  }, []);
  const toStart = useCallback(() => ref.current?.scrollTo({ left: 0 }), []);

  return { ref, edges, onScroll, page, toStart };
};
