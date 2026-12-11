"use client";

import { useEffect } from "react";

/** No page scroll under an overlay while it is mounted. */
export const useLockBodyScroll = () => {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
};
