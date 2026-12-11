"use client";

import { useRef } from "react";
import type { CommentInputHandle } from "../ui/comment-input";

/** Drives a CommentInput from outside: focus it (the comment icon) or start a reply «@Name ». */
export const useCommentComposer = (onOpen?: () => void) => {
  const inputRef = useRef<CommentInputHandle>(null);
  return {
    inputRef,
    focus: () => {
      onOpen?.();
      inputRef.current?.focus();
    },
    reply: (name: string) => {
      onOpen?.();
      inputRef.current?.prefill(`@${name} `);
    },
  };
};
