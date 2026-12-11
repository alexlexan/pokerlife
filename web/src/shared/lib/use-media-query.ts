"use client";

import { useSyncExternalStore } from "react";

/** Whether a CSS media query matches, live; `serverValue` during SSR and hydration. */
export const useMediaQuery = (query: string, serverValue: boolean): boolean =>
  useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => serverValue,
  );

/** md and up (the site's desktop breakpoint); true during SSR. */
export const useIsDesktop = (): boolean => useMediaQuery("(min-width: 768px)", true);
