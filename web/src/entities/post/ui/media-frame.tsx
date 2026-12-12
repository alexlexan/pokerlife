"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { frameRatio } from "../lib/media-fit";

type MediaFrameProps = {
  children: ReactNode;
  /** The frame's ratio (width / height) until the media's own ratio is known. */
  fallback?: number;
  className?: string;
};

/**
 * Full-width box for a post's media on a single-column view (mobile sheet, post page): it takes the ratio of the
 * first image / video inside it, clamped to 4:5…1.91:1, so a landscape photo is not letterboxed in a tall box.
 */
export const MediaFrame = ({ children, fallback = 4 / 3, className }: MediaFrameProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState<number | null>(null);

  const measure = (el: Element | null) => {
    if (ratio !== null) return;
    if (el instanceof HTMLImageElement && el.complete && el.naturalWidth && el.naturalHeight) {
      setRatio(el.naturalWidth / el.naturalHeight);
    } else if (el instanceof HTMLVideoElement && el.videoWidth && el.videoHeight) {
      setRatio(el.videoWidth / el.videoHeight);
    }
  };

  // media already loaded before hydration (SSR page, cached image) never fires a load event React sees
  useLayoutEffect(() => {
    measure(ref.current?.querySelector("img:not([aria-hidden]), video") ?? null);
  });

  return (
    <div
      ref={ref}
      onLoadCapture={(e) => measure(e.target as Element)}
      onLoadedMetadataCapture={(e) => measure(e.target as Element)}
      className={cn("flex w-full items-center justify-center overflow-hidden bg-black", className)}
      style={{ aspectRatio: String(frameRatio(ratio, fallback)) }}
    >
      {children}
    </div>
  );
};
