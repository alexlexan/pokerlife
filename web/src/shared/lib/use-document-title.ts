"use client";

import { useEffect } from "react";

/** Sets document.title while mounted (and `title` is given); puts the previous one back after. */
export const useDocumentTitle = (title: string | undefined) => {
  useEffect(() => {
    if (!title) return;
    const prev = document.title;
    document.title = title;
    return () => {
      document.title = prev;
    };
  }, [title]);
};
