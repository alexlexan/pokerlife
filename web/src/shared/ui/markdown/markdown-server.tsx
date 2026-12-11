import { MarkdownBody, type MarkdownProps } from "./markdown-body";

/**
 * Markdown rendered on the server only (no "use client" and only imported from Server Components),
 * so react-markdown stays out of the page's client bundle. Image groups still hydrate as carousels.
 * Import it from "@/shared/ui/markdown/server", never through the client barrel.
 */
export const ServerMarkdownText = (props: MarkdownProps) => <MarkdownBody {...props} />;
