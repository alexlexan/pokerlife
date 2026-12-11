"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import { postHref } from "@/entities/post";
import type { PostListHit } from "@/features/open-post";
import type { PostSummary } from "@/types/api";

export type ModalNav = {
  onClose: () => void;
  /** Undefined at the list's first / last post (or for a post opened outside any list). */
  onPrev?: () => void;
  onNext?: () => void;
};

const isTyping = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest("input, textarea, [contenteditable=true]"));

/**
 * Close = Back in history (once, however many times it is triggered); prev/next replace the URL within the list
 * the post was opened from, and moving forward near its end asks the list for more. Esc and ←/→ do the same
 * (arrows not while typing; a key a child already handled is skipped, e.g. Esc cancelling an armed delete).
 */
export const useModalNav = (hit: PostListHit<PostSummary> | null): ModalNav => {
  const router = useRouter();
  const closing = useRef(false);

  const onClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    router.back();
  }, [router]);

  const go = useCallback(
    (to: string | undefined, forward: boolean) => {
      if (!to) return;
      if (forward && hit?.nearEnd) hit.onNearEnd?.();
      router.replace(postHref(to), { scroll: false });
    },
    [hit, router],
  );

  const prevSlug = hit?.prev?.slug;
  const nextSlug = hit?.next?.slug;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === "Escape") onClose();
      if (isTyping(e.target)) return;
      if (e.key === "ArrowLeft") go(prevSlug, false);
      if (e.key === "ArrowRight") go(nextSlug, true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, go, prevSlug, nextSlug]);

  return {
    onClose,
    onPrev: prevSlug ? () => go(prevSlug, false) : undefined,
    onNext: nextSlug ? () => go(nextSlug, true) : undefined,
  };
};
