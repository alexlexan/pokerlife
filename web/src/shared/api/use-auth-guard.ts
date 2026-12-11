"use client";

import type { MouseEvent } from "react";
import { signIn, useSession } from "next-auth/react";

type Guarded = (e: MouseEvent) => void;

/**
 * Wraps a click handler for actions that need an account: a guest goes to Google sign-in instead.
 * The click never reaches a clickable card underneath (stopPropagation).
 */
export const useAuthGuard = () => {
  const { data: session } = useSession();
  return (fn: () => void): Guarded =>
    (e) => {
      e.stopPropagation();
      if (!session) {
        void signIn("google");
        return;
      }
      fn();
    };
};
