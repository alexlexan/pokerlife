"use client";

import { useEffect, useState } from "react";

/** How long the armed «Удалить?» waits for the second press. */
const CONFIRM_MS = 3000;

/**
 * Two-press confirmation inline: the first press arms it for a few seconds, the second one runs `action`.
 * `disarm` cancels (blur, Esc).
 */
export const useArmedConfirm = (action: () => void) => {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), CONFIRM_MS);
    return () => clearTimeout(id);
  }, [armed]);

  const press = () => {
    if (!armed) {
      setArmed(true);
      return;
    }
    setArmed(false);
    action();
  };

  return { armed, press, disarm: () => setArmed(false) };
};
