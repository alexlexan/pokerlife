"use client";

import { useCallback, useRef } from "react";

/** A textarea that grows with its text up to `maxHeight`, and back to one row when emptied. */
export const useAutosize = (maxHeight: number) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  const resize = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    // Empty: back to the one-row height (a wrapped placeholder would otherwise count in scrollHeight).
    if (!el.value) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [maxHeight]);

  return { ref, resize };
};
