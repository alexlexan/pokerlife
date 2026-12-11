"use client";

import { Play } from "lucide-react";
import { isVideoUrl } from "../lib/post-text";
import { AuthorCover, type CardAuthor } from "./author-cover";
import { FitImage } from "./fit-image";

type CardMediaProps = {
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
};

/**
 * Post media inside a card's fixed box (fills its positioned parent). A landscape image covers the box;
 * a portrait-ish one is shown whole over a blurred copy of itself. A video never shows a frame of its own:
 * its cover (`posterUrl`, or another still of the post) filling the box, else the author's photo blurred
 * with their avatar.
 */
export const CardMedia = ({ urls, poster, author, alt, sizes, box, eager, imageClassName, playBadge = true }: CardMediaProps) => {
  const video = isVideoUrl(urls[0]);
  const still = video ? (poster ?? urls.find((u) => !isVideoUrl(u))) : urls[0];

  if (!still) return <AuthorCover author={author} playBadge={playBadge} />;

  return (
    <>
      <FitImage key={still} src={still} alt={alt} sizes={sizes} box={box} eager={eager} cover={video} className={imageClassName} />
      {video && playBadge && (
        <span className="pointer-events-none absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm">
          <Play className="ml-0.5 size-5 fill-white" />
        </span>
      )}
    </>
  );
};
