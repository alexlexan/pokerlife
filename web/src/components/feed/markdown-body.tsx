import type { MouseEventHandler, ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import { Link } from "@/i18n/navigation";
import { internalRoute, isInternalHref } from "@/lib/seo";
import { RemoteImage } from "@/components/ui/remote-image";
import { POST_MEDIA_SIZES } from "@/lib/ui";
import { ImageCarousel } from "./image-carousel";

/**
 * Markdown rendering shared by the client `MarkdownText` (feed cards, post modal) and the server
 * `ServerMarkdownText` (the post page, which then ships no markdown parser to the browser).
 * No hooks and no event handlers here, so it renders in either environment (the i18n `Link` has a
 * server build that reads the request locale and a client one).
 */
export interface MarkdownProps {
  children: string;
  className?: string;
  truncate?: number;
  stripImages?: boolean;
}

/**
 * Truncate markdown-safe: avoid cutting inside markdown tokens.
 * Strips inline images before truncating.
 */
function safeTruncate(text: string, limit: number): string {
  // Strip images for truncated view
  const stripped = text.replace(/!\[.*?\]\(.*?\)\n?/g, "");
  if (stripped.length <= limit) return stripped;
  let cut = stripped.lastIndexOf(" ", limit);
  if (cut < limit * 0.5) cut = limit;
  let result = stripped.slice(0, cut);

  const boldCount = (result.match(/\*\*/g) || []).length;
  if (boldCount % 2 !== 0) result += "**";
  const italicCount = (result.match(/(?<!\*)\*(?!\*)/g) || []).length;
  if (italicCount % 2 !== 0) result += "*";
  const underscoreCount = (result.match(/(?<!\w)_(?!\w)|(?<=\w)_(?!\w)/g) || []).length;
  if (underscoreCount % 2 !== 0) result += "_";

  return result + "…";
}

type Segment =
  | { type: "text"; content: string }
  | { type: "images"; urls: string[] };

/**
 * Split markdown into alternating text and image-group segments.
 * Consecutive image lines become a single image group (carousel).
 */
function splitSegments(text: string): Segment[] {
  const lines = text.split("\n");
  const segments: Segment[] = [];
  let textBuf: string[] = [];
  let imgBuf: string[] = [];

  function flushText() {
    if (textBuf.length > 0) {
      const joined = textBuf.join("\n").trim();
      if (joined) segments.push({ type: "text", content: joined });
      textBuf = [];
    }
  }

  function flushImages() {
    if (imgBuf.length > 0) {
      segments.push({ type: "images", urls: [...imgBuf] });
      imgBuf = [];
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const imgMatch = line.match(/^!\[.*?\]\((.*?)\)$/);
    if (imgMatch) {
      flushText();
      imgBuf.push(imgMatch[1]);
    } else if (line.trim() === "" && imgBuf.length > 0) {
      // Empty line between images — check if next non-empty line is also an image
      const next = lines.slice(i + 1).find((l) => l.trim() !== "");
      if (next && /^!\[.*?\]\(.*?\)$/.test(next)) {
        continue; // skip empty line, keep grouping images
      }
      flushImages();
      textBuf.push(line);
    } else {
      flushImages();
      textBuf.push(line);
    }
  }
  flushText();
  flushImages();

  return segments;
}

export const linkClass = "text-primary underline underline-offset-2 hover:text-primary/80";

/**
 * A link in post text. Our own pages go through the i18n `Link` (soft navigation, and a bare
 * "/players/x" keeps the reader's locale: /en/players/x on the English site); an internal anchor or
 * relative link stays a plain same-tab <a>; anything else opens a new tab, nofollow (user/agent content).
 */
export function MdLink({ href, children, onClick }: { href?: string; children: ReactNode; onClick?: MouseEventHandler<HTMLAnchorElement> }) {
  const route = internalRoute(href);
  if (route) {
    return (
      <Link href={route.href} locale={route.locale} className={linkClass} onClick={onClick}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      {...(isInternalHref(href) ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
      className={linkClass}
      onClick={onClick}
    >
      {children}
    </a>
  );
}

export const mdComponents: Components = {
  h1: ({ children }) => <p className="font-bold mb-1">{children}</p>,
  h2: ({ children }) => <p className="font-semibold mb-1">{children}</p>,
  h3: ({ children }) => <p className="font-semibold mb-0.5">{children}</p>,
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  a: ({ href, children }) => <MdLink href={href}>{children}</MdLink>,
  img: ({ src, alt }) => (
    <span className="block my-3 overflow-hidden rounded-[10px]">
      <RemoteImage src={String(src ?? "")} alt={alt ?? ""} width={1600} height={1000} sizes={POST_MEDIA_SIZES} className="h-auto w-full" />
    </span>
  ),
};


export function MarkdownBody({ children, className, truncate, stripImages, components = mdComponents }: MarkdownProps & { components?: Components }) {
  // Strip images mode (compact cards) — remove inline images, render text only
  if (stripImages) {
    const stripped = children.replace(/!\[.*?\]\(.*?\)\n?/g, "").trim();
    return (
      <div className={className}>
        <ReactMarkdown remarkPlugins={[remarkBreaks]} components={components}>
          {stripped}
        </ReactMarkdown>
      </div>
    );
  }

  // Truncated mode — text only, no images
  if (truncate) {
    return (
      <div className={className}>
        <ReactMarkdown remarkPlugins={[remarkBreaks]} components={components}>
          {safeTruncate(children, truncate)}
        </ReactMarkdown>
      </div>
    );
  }

  // Full mode — split into text/image segments, render image groups as carousels
  return (
    <div className={className}>
      {splitSegments(children).map((seg, i) =>
        seg.type === "text" ? (
          <ReactMarkdown key={i} remarkPlugins={[remarkBreaks]} components={components}>
            {seg.content}
          </ReactMarkdown>
        ) : (
          <ImageCarousel key={i} urls={seg.urls} />
        )
      )}
    </div>
  );
}
