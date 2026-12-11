"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Whether a line-clamped block actually cuts its text (re-checked on resize). */
export const useClipped = (text: string) => {
  const ref = useRef<HTMLParagraphElement>(null);
  const [clipped, setClipped] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  return { ref, clipped };
};
