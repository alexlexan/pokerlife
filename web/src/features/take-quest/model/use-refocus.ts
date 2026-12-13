"use client";
// The press leaves a note (only when the control had the keyboard focus); the counterpart control that mounts for the
// same quest focuses itself (lib/refocus.ts).
import { useCallback, useEffect, useRef } from "react";
import { shouldRefocus, type Refocus } from "../lib/refocus";

let note: Refocus = null;

export const useRefocus = (key: string) => {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!shouldRefocus(note, key, Date.now())) return;
    note = null;
    ref.current?.focus();
  }, [key]);
  const leave = useCallback(() => {
    if (ref.current && document.activeElement === ref.current) note = { key, at: Date.now() };
  }, [key]);
  return { ref, leave };
};
