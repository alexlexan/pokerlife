import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import { ImageCarousel } from "../image-carousel";
import { mdComponents } from "./md-components";
import { safeTruncate, splitSegments, stripImages } from "./segments";

export type MarkdownProps = {
  children: string;
  className?: string;
  /** Text only, cut to about this many characters. */
  truncate?: number;
  /** Text only, whole (compact cards). */
  stripImages?: boolean;
};

type MarkdownBodyProps = MarkdownProps & { components?: Components };

const PLUGINS = [remarkBreaks];

/**
 * Markdown rendering shared by the client `MarkdownText` (feed cards, post modal) and the server
 * `ServerMarkdownText` (the post page, which then ships no markdown parser to the browser).
 * No hooks and no event handlers here, so it renders in either environment (the i18n `Link` has a
 * server build that reads the request locale and a client one).
 */
export const MarkdownBody = ({ children, className, truncate, stripImages: textOnly, components = mdComponents }: MarkdownBodyProps) => {
  if (textOnly || truncate) {
    return (
      <div className={className}>
        <ReactMarkdown remarkPlugins={PLUGINS} components={components}>
          {truncate ? safeTruncate(children, truncate) : stripImages(children)}
        </ReactMarkdown>
      </div>
    );
  }

  // Full mode: text segments as markdown, image groups as carousels
  return (
    <div className={className}>
      {splitSegments(children).map((seg, i) =>
        seg.type === "text" ? (
          <ReactMarkdown key={i} remarkPlugins={PLUGINS} components={components}>
            {seg.content}
          </ReactMarkdown>
        ) : (
          <ImageCarousel key={i} urls={seg.urls} />
        ),
      )}
    </div>
  );
};
