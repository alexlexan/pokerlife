"use client";

import type { Components } from "react-markdown";
import { MarkdownBody, type MarkdownProps } from "./markdown-body";
import { mdComponents } from "./md-components";
import { MdLink } from "./md-link";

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
export const MarkdownText = (props: MarkdownProps) => <MarkdownBody {...props} components={components} />;
