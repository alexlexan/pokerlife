"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import { isInternalHref } from "@/lib/seo";
import { ImageCarousel } from "./image-carousel";

interface Props {
  children: string;
  className?: string;
  truncate?: number;
  stripImages?: boolean;
}

/** Extract first image URL from markdown text */
export function extractFirstImage(text: string): string | null {
  const m = text.match(/!\[.*?\]\((.*?)\)/);
  return m?.[1] ?? null;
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

const mdComponents: Components = {
  h1: ({ children }) => <p className="font-bold mb-1">{children}</p>,
  h2: ({ children }) => <p className="font-semibold mb-1">{children}</p>,
  h3: ({ children }) => <p className="font-semibold mb-0.5">{children}</p>,
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  // Links to our own pages stay in the tab; everything else opens a new one.
  a: ({ href, children }) => (
    <a
      href={href}
      {...(isInternalHref(href) ? {} : { target: "_blank", rel: "noopener noreferrer" })}
      className="text-primary underline underline-offset-2 hover:text-primary/80"
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </a>
  ),
  img: ({ src, alt }) => (
    <span className="block my-3 overflow-hidden rounded-[10px]">
      <img src={String(src ?? "")} alt={alt ?? ""} loading="lazy" decoding="async" className="w-full h-auto" />
    </span>
  ),
};

export function MarkdownText({ children, className, truncate, stripImages }: Props) {
  // Strip images mode (compact cards) — remove inline images, render text only
  if (stripImages) {
    const stripped = children.replace(/!\[.*?\]\(.*?\)\n?/g, "").trim();
    return (
      <div className={className}>
        <ReactMarkdown remarkPlugins={[remarkBreaks]} components={mdComponents}>
          {stripped}
        </ReactMarkdown>
      </div>
    );
  }

  // Truncated mode — text only, no images
  if (truncate) {
    const text = safeTruncate(children, truncate);
    return (
      <div className={className}>
        <ReactMarkdown remarkPlugins={[remarkBreaks]} components={mdComponents}>
          {text}
        </ReactMarkdown>
      </div>
    );
  }

  // Full mode — split into text/image segments, render image groups as carousels
  const segments = splitSegments(children);

  return (
    <div className={className}>
      {segments.map((seg, i) =>
        seg.type === "text" ? (
          <ReactMarkdown key={i} remarkPlugins={[remarkBreaks]} components={mdComponents}>
            {seg.content}
          </ReactMarkdown>
        ) : (
          <ImageCarousel key={i} urls={seg.urls} />
        )
      )}
    </div>
  );
}
