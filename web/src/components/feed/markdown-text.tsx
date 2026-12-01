"use client";

import type { Components } from "react-markdown";
import { MarkdownBody, type MarkdownProps, linkClass, linkTarget, mdComponents } from "./markdown-body";

// Inside clickable cards a link must not also open the card.
const components: Components = {
  ...mdComponents,
  a: ({ href, children }) => (
    <a href={href} {...linkTarget(href)} className={linkClass} onClick={(e) => e.stopPropagation()}>
      {children}
    </a>
  ),
};

/** Client markdown (feed cards, post modal). The post page renders `ServerMarkdownText` instead. */
export function MarkdownText(props: MarkdownProps) {
  return <MarkdownBody {...props} components={components} />;
}
