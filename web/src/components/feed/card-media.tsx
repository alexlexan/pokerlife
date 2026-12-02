"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { RemoteImage } from "@/components/ui/remote-image";
import { Avatar } from "@/components/ui/avatar";
import { isVideoUrl } from "@/lib/derive";
import { mediaFit } from "@/lib/media-fit";
import { cn } from "@/lib/utils";

export type CardAuthor = { name: string; photoUrl: string | null };

/**
 * Post media inside a card's fixed box (fills its positioned parent). A landscape image covers the box;
 * a portrait-ish one is shown whole over a blurred copy of itself (Instagram-style). A video never shows
 * a frame of its own: its cover (`posterUrl`, or another still of the post) filling the box, else the author's photo blurred
 * with their avatar.
 */
export function CardMedia({
  urls,
  poster,
  author,
  alt,
  sizes,
  box,
  eager,
  imageClassName,
  playBadge = true,
}: {
  urls: string[];
  /** The post's `posterUrl`: the cover of a video post. */
  poster?: string | null;
  author: CardAuthor;
  alt: string;
  sizes: string;
  /** The box's width / height, e.g. 16/10 — media narrower than min(1.2, box) is contained. */
  box: number;
  eager?: boolean;
  /** Extra classes for the visible image (e.g. a hover zoom). */
  imageClassName?: string;
  /** Centered ▶ over a video's cover; off when the caller marks videos itself. */
  playBadge?: boolean;
}) {
  const video = isVideoUrl(urls[0]);
  const still = video ? (poster ?? urls.find((u) => !isVideoUrl(u))) : urls[0];

  return (
    <>
      {still ? (
        <FitImage
          key={still}
          src={still}
          alt={alt}
          sizes={sizes}
          box={box}
          eager={eager}
          cover={video}
          className={imageClassName}
        />
      ) : (
        <AuthorCover author={author} playBadge={playBadge} />
      )}
      {still && video && playBadge && (
        <span className="pointer-events-none absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm">
          <Play className="ml-0.5 size-5 fill-white" />
        </span>
      )}
    </>
  );
}

/** Image whose fit is decided by its natural ratio once loaded (cover until then); `cover` always fills the box. */
function FitImage({
  src,
  alt,
  sizes,
  box,
  eager,
  cover,
  className,
}: {
  src: string;
  alt: string;
  sizes: string;
  box: number;
  eager?: boolean;
  /** A video's cover: always object-cover. */
  cover?: boolean;
  className?: string;
}) {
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
}

/** Video without a still: the author's photo blurred as the backdrop, their avatar in the middle. */
function AuthorCover({ author, playBadge }: { author: CardAuthor; playBadge: boolean }) {
  return (
    <span aria-hidden className="absolute inset-0 overflow-hidden bg-surface-2">
      {author.photoUrl && (
        <RemoteImage
          src={author.photoUrl}
          alt=""
          fill
          sizes="200px"
          className="scale-125 object-cover blur-[24px] brightness-[0.6]"
        />
      )}
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <Avatar
          src={author.photoUrl}
          name={author.name}
          className="size-12 shadow-[0_0_0_2px_rgb(255_255_255/0.85)] md:size-16"
        />
        {playBadge && (
          <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white md:size-7">
            <Play className="ml-px size-3 fill-white md:size-3.5" />
          </span>
        )}
      </span>
    </span>
  );
}
