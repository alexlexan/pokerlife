"use client";

import { useSyncExternalStore } from "react";

const DESKTOP = "(min-width: 768px)";

/** md and up (the site's desktop breakpoint); true during SSR. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}
