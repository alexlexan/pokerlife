"use client";
// The previous /achievements visit (ms) for the «new» marks; null on the first visit. This visit is stored when the
// page unmounts or the tab is hidden for good (pagehide), so the marks show once.
import { useEffect, useState } from "react";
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

export const useSeenAt = (): number | null => {
  // my progress loads only after hydration, so reading storage in the initialiser can't change the server-rendered markup
  const [seenAt] = useState<number | null>(() => (typeof window === "undefined" ? null : read()));
  useEffect(() => {
    window.addEventListener("pagehide", write);
    return () => {
      window.removeEventListener("pagehide", write);
      write();
    };
  }, []);
  return seenAt;
};
