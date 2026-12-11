"use client";

import { useEffect, useState } from "react";

/**
 * Callback ref for an element near the end of a list: `onVisible` runs when it comes within `rootMargin` of the
 * viewport. A callback ref, so it follows the node when it remounts. The observer is re-created whenever
 * `onVisible` changes: a new observer reports at once, so a sentinel still on screen after the list grew keeps
 * loading instead of waiting for a scroll that never comes.
 */
export const useSentinel = (onVisible: () => void, rootMargin = "400px 0px") => {
  const [node, setNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!node) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && onVisible(), { rootMargin });
    io.observe(node);
    return () => io.disconnect();
  }, [node, onVisible, rootMargin]);

  return setNode;
};
