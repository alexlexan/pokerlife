"use client";

import type { Components } from "react-markdown";
import { MarkdownBody, MdLink, type MarkdownProps, mdComponents } from "./markdown-body";

// Inside clickable cards a link must not also open the card.
const components: Components = {
  ...mdComponents,
  a: ({ href, children }) => (
    <MdLink href={href} onClick={(e) => e.stopPropagation()}>
      {children}
    </MdLink>
  ),
};

/** Client markdown (feed cards, post modal). The post page renders `ServerMarkdownText` instead. */
export function MarkdownText(props: MarkdownProps) {
  return <MarkdownBody {...props} components={components} />;
}
