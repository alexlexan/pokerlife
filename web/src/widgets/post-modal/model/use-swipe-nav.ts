"use client";

import { useRef, type TouchEvent } from "react";

const MIN_DX = 60;
const MAX_MS = 700;
/** Horizontal distance must beat vertical by this factor (a reading scroll is not a swipe). */
const DOMINANCE = 1.5;

/**
 * Horizontal swipe on the mobile post sheet → previous / next post. Ignored when it starts inside
 * `[data-swipe-ignore]` (the media carousel swipes its own photos) or a text field, and when the gesture is
 * mostly vertical (reading scroll).
 */
export const useSwipeNav = (onPrev?: () => void, onNext?: () => void) => {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);

  return {
    onTouchStart: (e: TouchEvent) => {
      const target = e.target as Element;
      const touch = e.touches[0];
      const ignored = target.closest("[data-swipe-ignore], input, textarea, [contenteditable=true]");
      start.current = e.touches.length === 1 && !ignored ? { x: touch.clientX, y: touch.clientY, t: Date.now() } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - s.x;
      const dy = touch.clientY - s.y;
      if (Math.abs(dx) < MIN_DX || Math.abs(dx) < Math.abs(dy) * DOMINANCE || Date.now() - s.t > MAX_MS) return;
      (dx < 0 ? onNext : onPrev)?.();
    },
  };
};
