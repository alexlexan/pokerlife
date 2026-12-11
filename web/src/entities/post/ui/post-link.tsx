"use client";

import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { postHref } from "../lib/post-href";

type PostLinkProps = {
  slug: string;
  children: ReactNode;
};

/**
 * Real link to the post page so crawlers (and middle-click / cmd-click) reach it;
 * a plain click is left to the card, which opens the modal.
 */
export const PostLink = ({ slug, children }: PostLinkProps) => (
  <Link
    href={postHref(slug)}
    onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
        e.stopPropagation();
        return;
      }
      e.preventDefault();
    }}
    className="hover:underline"
  >
    {children}
  </Link>
);
