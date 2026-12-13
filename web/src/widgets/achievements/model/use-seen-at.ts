"use client";
// The previous /achievements visit (ms) for the «new» marks; null on the first visit. This visit is stored when the
// page unmounts or the tab is hidden for good (pagehide), so the marks show once — but only after my progress fetched
// on this visit has rendered: leaving while it loads (or after it failed) keeps the marks for the next visit.
import { useEffect, useRef, useState } from "react";
import { SEEN_STORAGE_KEY } from "@/entities/achievement";

const read = (): number | null => {
  try {
    return Number(localStorage.getItem(SEEN_STORAGE_KEY)) || null;
  } catch {
    return null;
  }
};

const write = () => {
  try {
    localStorage.setItem(SEEN_STORAGE_KEY, String(Date.now()));
  } catch {
    // storage off (private mode): no «new» marks, nothing else breaks
  }
};

/** `shown`: fresh progress (fetched after this mount) is on screen. */
export const useSeenAt = (shown: boolean): number | null => {
  // my progress loads only after hydration, so reading storage in the initialiser can't change the server-rendered markup
  const [seenAt] = useState<number | null>(() => (typeof window === "undefined" ? null : read()));
  const seen = useRef(false);
  useEffect(() => {
    // an effect runs after the commit: the marks have been drawn
    if (shown) seen.current = true;
  }, [shown]);
  useEffect(() => {
    const leave = () => {
      if (seen.current) write();
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);
  return seenAt;
};
