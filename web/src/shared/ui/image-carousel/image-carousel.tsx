"use client";

import { useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { POST_MEDIA_SIZES } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { RemoteImage } from "@/components/ui/remote-image";
import { CarouselArrow } from "./carousel-arrow";
import { useSnapScroll } from "./use-snap-scroll";

type ImageCarouselProps = {
  urls: string[];
  /** What the images show (the post title); empty = decorative. */
  alt?: string;
};

/** Images of a post one at a time: swipe / arrows / dots, with an «n/total» badge. A single image is shown plain. */
export const ImageCarousel = ({ urls, alt = "" }: ImageCarouselProps) => {
  const t = useTranslations("feed");
  const { ref, active, onScroll, scrollTo } = useSnapScroll<HTMLDivElement>();
  const [aspectRatio, setAspectRatio] = useState(4 / 3);

  // The strip takes the first slide's aspect ratio once it loads (read from the optimized image itself,
  // so the raw original is never downloaded just to measure it).
  const onFirstLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (w && h) setAspectRatio(w / h);
  };
  const slideLabel = (i: number) => t("slide", { n: i + 1, total: urls.length });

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
      <div
        ref={ref}
        onScroll={onScroll}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-[10px]"
        style={{ aspectRatio: String(aspectRatio) }}
      >
        {urls.map((url, i) => (
          <div key={i} className="relative h-full w-full flex-none snap-center">
            <RemoteImage
              src={url}
              alt={alt ? `${alt} (${i + 1}/${urls.length})` : slideLabel(i)}
              fill
              sizes={POST_MEDIA_SIZES}
              loading={i === 0 ? "eager" : "lazy"}
              onLoad={i === 0 ? onFirstLoad : undefined}
              className="object-contain"
            />
          </div>
        ))}
      </div>

      {active > 0 && <CarouselArrow side="left" label={t("prev")} onClick={() => scrollTo(active - 1)} />}
      {active < urls.length - 1 && <CarouselArrow side="right" label={t("next")} onClick={() => scrollTo(active + 1)} />}

      <div className="mt-2 flex justify-center gap-1.5">
        {urls.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={slideLabel(i)}
            aria-current={i === active}
            onClick={() => scrollTo(i)}
            className={cn("h-1.5 rounded-full transition-all", i === active ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/30")}
          />
        ))}
      </div>

      <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs-plus text-white">
        {active + 1}/{urls.length}
      </span>
    </div>
  );
};
