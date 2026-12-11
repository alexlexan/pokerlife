"use client";

import { useState } from "react";
import { RemoteImage } from "@/components/ui/remote-image";
import { cn } from "@/lib/utils";
import { mediaFit } from "../lib/media-fit";

type FitImageProps = {
  src: string;
  alt: string;
  sizes: string;
  /** The box's width / height. */
  box: number;
  eager?: boolean;
  /** A video's cover: always object-cover. */
  cover?: boolean;
  className?: string;
};

/**
 * Image whose fit is decided by its natural ratio once loaded (cover until then); `cover` always fills the box.
 * A contained image sits over a blurred copy of itself (Instagram-style).
 */
export const FitImage = ({ src, alt, sizes, box, eager, cover, className }: FitImageProps) => {
  const [ratio, setRatio] = useState<number | null>(null);
  const fit = cover ? "cover" : mediaFit(ratio, box);

  return (
    <>
      {fit === "contain" && (
        <RemoteImage
          src={src}
          alt=""
          aria-hidden
          fill
          sizes={sizes}
          className="scale-110 object-cover blur-[24px] brightness-[0.7]"
        />
      )}
      <RemoteImage
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        loading={eager ? "eager" : undefined}
        fetchPriority={eager ? "high" : undefined}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth && img.naturalHeight) setRatio(img.naturalWidth / img.naturalHeight);
        }}
        className={cn(fit === "contain" ? "object-contain" : "object-cover", className)}
      />
    </>
  );
};
