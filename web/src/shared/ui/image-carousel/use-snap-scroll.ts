"use client";

import { useCallback, useRef, useState } from "react";

/** A horizontal snap strip of full-width slides: which slide shows, and a smooth scroll to any slide. */
export const useSnapScroll = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const [active, setActive] = useState(0);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (el) setActive(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  const scrollTo = useCallback((index: number) => {
    const el = ref.current;
    el?.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
  }, []);

  return { ref, active, onScroll, scrollTo };
};
