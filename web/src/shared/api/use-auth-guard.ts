"use client";

import type { MouseEvent } from "react";
import { useSession } from "next-auth/react";
import { goToSignIn } from "./sign-in";

type Guarded = (e: MouseEvent) => void;

/**
 * Wraps a click handler for actions that need an account: a guest goes to the sign-in page instead.
 * The click never reaches a clickable card underneath (stopPropagation).
 */
export const useAuthGuard = () => {
  const { data: session } = useSession();
  return (fn: () => void): Guarded =>
    (e) => {
      e.stopPropagation();
      if (!session) {
        goToSignIn();
        return;
      }
      fn();
    };
};
