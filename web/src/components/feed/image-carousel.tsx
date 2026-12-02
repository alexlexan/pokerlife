"use client";

import { useRef, useState, useCallback, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FOCUS_RING, POST_MEDIA_SIZES } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { RemoteImage } from "@/components/ui/remote-image";

interface Props {
  urls: string[];
  /** What the images show (the post title); empty = decorative. */
  alt?: string;
}

export function ImageCarousel({ urls, alt = "" }: Props) {
  const t = useTranslations("feed");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [aspectRatio, setAspectRatio] = useState(4 / 3);

  // The strip takes the first slide's aspect ratio once it loads (read from the optimized image itself,
  // so the raw original is never downloaded just to measure it).
  const onFirstLoad = useCallback((e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (w && h) setAspectRatio(w / h);
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    setActive(idx);
  }, []);

  const scrollTo = useCallback((idx: number) => {
    scrollRef.current?.scrollTo({ left: idx * scrollRef.current.clientWidth, behavior: "smooth" });
  }, []);

  if (urls.length === 0) return null;

  if (urls.length === 1) {
    return (
      <div className="my-3 overflow-hidden rounded-[10px]">
        <RemoteImage src={urls[0]} alt={alt} width={1600} height={1000} sizes={POST_MEDIA_SIZES} className="h-auto w-full" />
      </div>
    );
  }

  return (
    <div className="group relative my-3" onClick={(e) => e.stopPropagation()}>
      {/* Scrollable strip */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory overflow-hidden rounded-[10px]"
        style={{
          overflowX: "auto",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          aspectRatio: String(aspectRatio),
        }}
      >
        {urls.map((url, i) => (
          <div key={i} className="relative w-full h-full flex-none snap-center">
            <RemoteImage
              src={url}
              alt={alt ? `${alt} (${i + 1}/${urls.length})` : t("slide", { n: i + 1, total: urls.length })}
              fill
              sizes={POST_MEDIA_SIZES}
              loading={i === 0 ? "eager" : "lazy"}
              onLoad={i === 0 ? onFirstLoad : undefined}
              className="object-contain"
            />
          </div>
        ))}
      </div>

      {/* Left arrow — hidden on mobile, visible on hover on desktop */}
      {active > 0 && (
        <button
          type="button"
          aria-label={t("prev")}
          onClick={() => scrollTo(active - 1)}
          className={cn(FOCUS_RING, "hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-black/70")}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}

      {/* Right arrow */}
      {active < urls.length - 1 && (
        <button
          type="button"
          aria-label={t("next")}
          onClick={() => scrollTo(active + 1)}
          className={cn(FOCUS_RING, "hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-black/70")}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}

      {/* Dots */}
      <div className="flex justify-center gap-1.5 mt-2">
        {urls.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={t("slide", { n: i + 1, total: urls.length })}
            aria-current={i === active}
            onClick={() => scrollTo(i)}
            className={`h-1.5 rounded-full transition-all ${
              i === active ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/30"
            }`}
          />
        ))}
      </div>

      {/* Counter badge */}
      <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs-plus text-white">
        {active + 1}/{urls.length}
      </span>
    </div>
  );
}
