"use client";
// web/src/widgets/achievement-notices/model/use-hold.ts — «Не мешаем» (design Tg51hCVTgE): while a dialog, popover or
// sheet is open (a stake, the quiz, the ☰ menu, a post) or something is fullscreen (a stream), new notices wait and the
// toasts on screen pause. Our own moment carries data-achievement-notice and doesn't count.
import { useEffect, useState } from "react";

const busy = (): boolean =>
  !!document.fullscreenElement || !!document.querySelector('[role="dialog"]:not([data-achievement-notice])');

export const useHold = (): boolean => {
  // true until the first check: nothing pops up before the page has settled
  const [hold, setHold] = useState(true);
  useEffect(() => {
    const tick = () => setHold(busy());
    tick();
    const id = window.setInterval(tick, 1000);
    document.addEventListener("fullscreenchange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("fullscreenchange", tick);
    };
  }, []);
  return hold;
};
