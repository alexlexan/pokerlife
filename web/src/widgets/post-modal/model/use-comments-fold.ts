"use client";

import { useState } from "react";

/** Fold state of the mobile sheet's comments; replying or commenting unfolds them. */
export const useCommentsFold = () => {
  const [showComments, setShowComments] = useState(false);
  return {
    showComments,
    open: () => setShowComments(true),
    toggle: () => setShowComments((v) => !v),
  };
};
