"use client";

import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";

/** Slides from the end at which the feed asks for its next page. */
const PREFETCH_FROM_END = 5;

/** Embla carousel centred on a slide; tracks the selected slide and calls `onNearEnd` close to the end. */
export const useCarousel = (count: number, onNearEnd: () => void) => {
  const [emblaRef, embla] = useEmblaCarousel({ align: "center", containScroll: false });
  const [selected, setSelected] = useState(0);

  const onSelect = useCallback(() => {
    if (!embla) return;
    const index = embla.selectedScrollSnap();
    setSelected(index);
    if (index >= count - PREFETCH_FROM_END) onNearEnd();
  }, [embla, count, onNearEnd]);

  useEffect(() => {
    if (!embla) return;
    embla.on("select", onSelect);
    embla.on("reInit", onSelect);
    return () => {
      embla.off("select", onSelect);
      embla.off("reInit", onSelect);
    };
  }, [embla, onSelect]);

  return {
    emblaRef,
    selected,
    scrollTo: (i: number) => embla?.scrollTo(i),
    scrollPrev: () => embla?.scrollPrev(),
    scrollNext: () => embla?.scrollNext(),
  };
};
