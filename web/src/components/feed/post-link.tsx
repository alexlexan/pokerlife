"use client";

import { Link } from "@/i18n/navigation";

/**
 * Real link to the post page so crawlers (and middle-click / cmd-click) reach it;
 * a plain click is left to the card, which opens the modal.
 */
export function PostLink({ slug, children }: { slug: string; children: React.ReactNode }) {
  return (
    <Link
      href={`/posts/${slug}`}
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
}
